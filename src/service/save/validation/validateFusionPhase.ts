import type {
  SaveValidationIssue,
} from '../saveTypes.ts'
import {
  addSaveIssue,
  isRecord,
  requireArrayField,
  requireFiniteNumberField,
  requireRecordField,
  requireStringField,
} from './saveValidationHelpers.ts'
import {
  validateCharacterSave,
} from './validateCharacterSave.ts'
import type {
  SaveValidationDependencies,
} from './saveValidationTypes.ts'

function validateSelection(
  preview: Record<string, unknown>,
  path: string,
  issues: SaveValidationIssue[],
): void {
  const selection = requireRecordField(
    preview,
    'selection',
    path,
    issues,
  )

  if (selection === null) {
    return
  }

  const mainCharacterId = requireStringField(
    selection,
    'mainCharacterId',
    `${path}.selection`,
    issues,
  )
  const materialIds = requireArrayField(
    selection,
    'rosterMaterialCharacterIds',
    `${path}.selection`,
    issues,
  )

  materialIds?.forEach((materialId, index) => {
    if (
      typeof materialId !== 'string'
      || materialId === mainCharacterId
    ) {
      addSaveIssue(issues, {
        code: 'FUSION_SELECTION_INVALID',
        path:
          `${path}.selection.rosterMaterialCharacterIds[${index}]`,
        actualValue: materialId,
        expected:
          'a material id different from the main character',
      })
    }
  })

  if (
    selection.targetSkillType !== 'active'
    && selection.targetSkillType !== 'passive'
  ) {
    addSaveIssue(issues, {
      code: 'FUSION_SELECTION_INVALID',
      path: `${path}.selection.targetSkillType`,
      actualValue: selection.targetSkillType,
      expected: 'active or passive',
    })
  }
}

function validatePreview(
  pending: Record<string, unknown>,
  path: string,
  dependencies: SaveValidationDependencies,
  issues: SaveValidationIssue[],
): void {
  const preview = requireRecordField(
    pending,
    'preview',
    path,
    issues,
  )

  if (preview === null) {
    return
  }

  validateCharacterSave(
    preview.mainCharacter,
    `${path}.preview.mainCharacter`,
    dependencies,
    issues,
    'roster',
  )
  validateSelection(preview, `${path}.preview`, issues)
  requireArrayField(
    preview,
    'materials',
    `${path}.preview`,
    issues,
  )
  requireRecordField(
    preview,
    'currentSkillProgress',
    `${path}.preview`,
    issues,
  )
  requireRecordField(
    preview,
    'projectedSkillProgress',
    `${path}.preview`,
    issues,
  )

  ;[
    'totalSkillExperience',
    'levelsGained',
    'discardedExperience',
    'newSkillDiscoveryChance',
  ].forEach((key) => {
    requireFiniteNumberField(
      preview,
      key,
      `${path}.preview`,
      issues,
      {
        minimum: 0,
      },
    )
  })
}

export function validateFusionPhase(
  round: Record<string, unknown>,
  dependencies: SaveValidationDependencies,
  characterIds: ReadonlySet<string>,
  issues: SaveValidationIssue[],
): void {
  const phase = requireRecordField(
    round,
    'fusionPhase',
    'currentRound',
    issues,
  )

  if (phase === null || phase.status === 'closed') {
    return
  }

  if (phase.status === 'awaiting_new_skill_choice') {
    const pending = requireRecordField(
      phase,
      'pendingResult',
      'currentRound.fusionPhase',
      issues,
    )

    if (pending !== null) {
      validatePreview(
        pending,
        'currentRound.fusionPhase.pendingResult',
        dependencies,
        issues,
      )
      const newSkill = requireRecordField(
        pending,
        'newSkill',
        'currentRound.fusionPhase.pendingResult',
        issues,
      )
      if (newSkill !== null) {
        let configuredIds: ReadonlySet<string> = new Set()

        if (newSkill.type === 'active') {
          configuredIds = new Set(
            dependencies.characterGenerationConfig.activeSkills.map(
              ({ id }) => id,
            ),
          )
        } else if (newSkill.type === 'passive') {
          configuredIds = new Set(
            dependencies.characterGenerationConfig.passiveAbilities.map(
              ({ id }) => id,
            ),
          )
        }

        if (
          (newSkill.type !== 'active'
            && newSkill.type !== 'passive')
          || typeof newSkill.id !== 'string'
          || !configuredIds.has(newSkill.id)
        ) {
          addSaveIssue(issues, {
            code: 'FUSION_NEW_SKILL_INVALID',
            path:
              'currentRound.fusionPhase.pendingResult.newSkill',
            actualValue: newSkill,
            expected: 'a configured active or passive skill',
          })
        }
      }
      requireFiniteNumberField(
        pending,
        'settledLifetimeFusionExperienceReceived',
        'currentRound.fusionPhase.pendingResult',
        issues,
        {
          minimum: 0,
        },
      )
    }
    return
  }

  if (phase.status !== 'awaiting_active_skill_branch_choice') {
    addSaveIssue(issues, {
      code: 'FUSION_PHASE_INVALID',
      path: 'currentRound.fusionPhase.status',
      actualValue: phase.status,
      expected: 'a persisted fusion phase',
    })
    return
  }

  if (phase.source === 'existing_character') {
    const characterId = requireStringField(
      phase,
      'characterId',
      'currentRound.fusionPhase',
      issues,
    )

    if (
      characterId !== null
      && !characterIds.has(characterId)
    ) {
      addSaveIssue(issues, {
        code: 'FUSION_CHARACTER_NOT_FOUND',
        path: 'currentRound.fusionPhase.characterId',
        actualValue: characterId,
        expected: 'an existing roster character id',
      })
    }
    return
  }

  if (phase.source !== 'fusion') {
    addSaveIssue(issues, {
      code: 'FUSION_SOURCE_INVALID',
      path: 'currentRound.fusionPhase.source',
      actualValue: phase.source,
      expected: 'fusion or existing_character',
    })
    return
  }

  const pending = requireRecordField(
    phase,
    'pendingResult',
    'currentRound.fusionPhase',
    issues,
  )

  if (pending !== null) {
    validatePreview(
      pending,
      'currentRound.fusionPhase.pendingResult',
      dependencies,
      issues,
    )
    validateCharacterSave(
      pending.settledMainCharacter,
      'currentRound.fusionPhase.pendingResult.settledMainCharacter',
      dependencies,
      issues,
      'roster',
    )
  }
}
