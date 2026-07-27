import type {
  ActiveSkillBranch,
} from '../../configs/combat/activeSkills.ts'
import type {
  ActiveSkillConfig,
} from '../../configs/combat/activeSkills.ts'
import type {
  PassiveAbilityConfig,
} from '../../configs/combat/passiveAbilities.ts'
import type {
  FusionConfig,
} from '../../configs/fusion/fusionConfig.ts'
import type {
  RandomSource,
  RosterCharacter,
} from '../character/characterTypes.ts'
import {
  requiresActiveSkillBranch,
} from '../character/activeSkillBranch.ts'
import {
  createRosterFusionPreview,
} from './createRosterFusionPreview.ts'
import type {
  ConfirmRosterFusionResult,
  DiscoveredSkill,
  FusionNewSkillChoice,
  FusionCandidateBatch,
  FusionProfessionConfig,
  PendingRosterFusionBranchResult,
  PendingRosterFusionResult,
  ResolvePendingRosterFusionBranchResult,
  ResolvePendingRosterFusionResult,
  RosterFusionPreview,
  RosterFusionSelection,
} from './fusionTypes.ts'

interface ConfirmRosterFusionOptions {
  readonly activeSkills: readonly ActiveSkillConfig[]
  readonly candidateBatch: FusionCandidateBatch
  readonly config: FusionConfig
  readonly passiveAbilities: readonly PassiveAbilityConfig[]
  readonly professions: readonly FusionProfessionConfig[]
  readonly randomSource: RandomSource
  readonly roster: readonly RosterCharacter[]
  readonly selection: RosterFusionSelection
  readonly unavailableCharacterIds: ReadonlySet<string>
}

interface ResolvePendingRosterFusionOptions {
  readonly candidateBatch: FusionCandidateBatch
  readonly choice: FusionNewSkillChoice
  readonly pendingResult: PendingRosterFusionResult
  readonly roster: readonly RosterCharacter[]
}

interface ResolvePendingRosterFusionBranchOptions {
  readonly branch: ActiveSkillBranch
  readonly candidateBatch: FusionCandidateBatch
  readonly pendingResult: PendingRosterFusionBranchResult
  readonly roster: readonly RosterCharacter[]
}

function getFusionRandomValue(
  randomSource: RandomSource,
  context: string,
): number {
  const randomValue = randomSource()

  if (
    !Number.isFinite(randomValue)
    || randomValue < 0
    || randomValue >= 1
  ) {
    throw new Error(
      `Cannot resolve roster fusion ${context}: random source returned ${randomValue}; expected a finite number from 0 (inclusive) to 1 (exclusive)`,
    )
  }

  return randomValue
}

function discoverNewSkill(
  preview: RosterFusionPreview,
  activeSkills: readonly ActiveSkillConfig[],
  passiveAbilities: readonly PassiveAbilityConfig[],
  randomSource: RandomSource,
): DiscoveredSkill {
  const candidates: readonly DiscoveredSkill[] =
    preview.targetSkillType === 'active'
      ? activeSkills
          .filter(
            ({ id }) => id !== preview.mainCharacter.activeSkillId,
          )
          .map(({ id }) => ({
            type: 'active' as const,
            id,
          }))
      : passiveAbilities
      .filter(
        ({ id }) => id !== preview.mainCharacter.passiveAbilityId,
      )
      .map(({ id }) => ({
        type: 'passive' as const,
        id,
      }))

  if (candidates.length === 0) {
    throw new Error(
      'Cannot resolve roster fusion new skill: candidate pool is empty after excluding equipped skills',
    )
  }

  const randomValue = getFusionRandomValue(
    randomSource,
    'new skill selection',
  )
  const candidate = candidates[
    Math.floor(randomValue * candidates.length)
  ]

  if (!candidate) {
    throw new Error(
      'Cannot resolve roster fusion new skill: calculated candidate index is outside the pool',
    )
  }

  return candidate
}

function applySettledFusionExperience(
  character: RosterCharacter,
  preview: RosterFusionPreview,
): RosterCharacter {
  const settledCharacter = preview.targetSkillType === 'active'
    ? {
        ...character,
        activeSkillProgress: {
          ...preview.projectedSkillProgress,
          branch: character.activeSkillProgress.branch,
        },
      }
    : {
        ...character,
        passiveAbilityProgress: preview.projectedSkillProgress,
      }

  return {
    ...settledCharacter,
    lifetimeFusionExperienceReceived:
      character.lifetimeFusionExperienceReceived
      + preview.totalSkillExperience,
  }
}

function removeMaterialsAndUpdateMain(
  roster: readonly RosterCharacter[],
  preview: RosterFusionPreview,
  updateMain: (character: RosterCharacter) => RosterCharacter,
): readonly RosterCharacter[] {
  const materialCharacterIds = new Set(
    preview.selection.rosterMaterialCharacterIds,
  )

  return roster.flatMap((character) => {
    if (materialCharacterIds.has(character.id)) {
      return []
    }

    return [
      character.id === preview.mainCharacter.id
        ? updateMain(character)
        : character,
    ]
  })
}

export function confirmRosterFusion({
  activeSkills,
  candidateBatch,
  config,
  passiveAbilities,
  professions,
  randomSource,
  roster,
  selection,
  unavailableCharacterIds,
}: ConfirmRosterFusionOptions): ConfirmRosterFusionResult {
  const previewResult = createRosterFusionPreview({
    candidateBatch,
    config,
    professions,
    roster,
    selection,
    unavailableCharacterIds,
  })

  if (!previewResult.ok) {
    return previewResult
  }

  const preview = previewResult.preview
  const discoveryRoll = getFusionRandomValue(
    randomSource,
    'new skill discovery',
  )

  if (discoveryRoll >= preview.newSkillDiscoveryChance) {
    const settledMainCharacter = applySettledFusionExperience(
      preview.mainCharacter,
      preview,
    )

    if (
      requiresActiveSkillBranch(
        settledMainCharacter.activeSkillProgress,
      )
    ) {
      return {
        ok: true,
        status: 'awaiting_active_skill_branch_choice',
        pendingResult: {
          preview,
          settledMainCharacter,
        },
        roster,
      }
    }

    return {
      ok: true,
      status: 'completed',
      preview,
      roster: removeMaterialsAndUpdateMain(
        roster,
        preview,
        (character) =>
          applySettledFusionExperience(character, preview),
      ),
    }
  }

  const newSkill = discoverNewSkill(
    preview,
    activeSkills,
    passiveAbilities,
    randomSource,
  )
  return {
    ok: true,
    status: 'awaiting_new_skill_choice',
    pendingResult: {
      preview,
      newSkill,
      settledLifetimeFusionExperienceReceived:
        preview.mainCharacter.lifetimeFusionExperienceReceived
        + preview.totalSkillExperience,
    },
    roster,
  }
}

function validatePendingFusionReferences(
  candidateBatch: FusionCandidateBatch,
  preview: RosterFusionPreview,
  roster: readonly RosterCharacter[],
):
  | {
      readonly ok: true
    }
  | {
      readonly ok: false
      readonly reason:
        | 'main_character_not_found'
        | 'material_not_found'
        | 'candidate_batch_not_found'
        | 'candidate_not_found'
    } {
  const mainCharacterExists = roster.some(
    ({ id }) => id === preview.mainCharacter.id,
  )

  if (!mainCharacterExists) {
    return {
      ok: false,
      reason: 'main_character_not_found',
    }
  }

  const availableCharacterIds = new Set(
    roster.map(({ id }) => id),
  )
  const materialExists =
    preview.selection.rosterMaterialCharacterIds.every(
      (materialCharacterId) =>
        availableCharacterIds.has(materialCharacterId),
    )

  if (!materialExists) {
    return {
      ok: false,
      reason: 'material_not_found',
    }
  }

  const candidateMaterialId = preview.selection.candidateMaterialId

  if (candidateMaterialId === null) {
    return {
      ok: true,
    }
  }

  if (!candidateBatch) {
    return {
      ok: false,
      reason: 'candidate_batch_not_found',
    }
  }

  const candidateExists = candidateBatch.candidates.some(
    ({ id }) => id === candidateMaterialId,
  )

  return candidateExists
    ? {
        ok: true,
      }
    : {
        ok: false,
        reason: 'candidate_not_found',
      }
}

function acceptNewSkill(
  character: RosterCharacter,
  pendingResult: PendingRosterFusionResult,
): RosterCharacter {
  const {
    newSkill,
    preview,
    settledLifetimeFusionExperienceReceived,
  } = pendingResult
  const settledLevel = preview.projectedSkillProgress.level

  if (newSkill.type === 'active') {
    return {
      ...character,
      activeSkillId: newSkill.id,
      activeSkillProgress: {
        level: settledLevel,
        experience: 0,
        branch: null,
      },
      lifetimeFusionExperienceReceived:
        settledLifetimeFusionExperienceReceived,
    }
  }

  return {
    ...character,
    passiveAbilityId: newSkill.id,
    passiveAbilityProgress: {
      level: settledLevel,
      experience: 0,
    },
    lifetimeFusionExperienceReceived:
      settledLifetimeFusionExperienceReceived,
  }
}

export function resolvePendingRosterFusion({
  candidateBatch,
  choice,
  pendingResult,
  roster,
}: ResolvePendingRosterFusionOptions): ResolvePendingRosterFusionResult {
  const validationResult = validatePendingFusionReferences(
    candidateBatch,
    pendingResult.preview,
    roster,
  )

  if (!validationResult.ok) {
    return validationResult
  }

  const settledMainCharacter =
    choice === 'keep_original'
      ? applySettledFusionExperience(
          pendingResult.preview.mainCharacter,
          pendingResult.preview,
        )
      : acceptNewSkill(
          pendingResult.preview.mainCharacter,
          pendingResult,
        )

  if (
    requiresActiveSkillBranch(
      settledMainCharacter.activeSkillProgress,
    )
  ) {
    return {
      ok: true,
      status: 'awaiting_active_skill_branch_choice',
      pendingResult: {
        preview: pendingResult.preview,
        settledMainCharacter,
      },
      roster,
    }
  }

  return {
    ok: true,
    status: 'completed',
    roster: removeMaterialsAndUpdateMain(
      roster,
      pendingResult.preview,
      choice === 'keep_original'
        ? (character) =>
            applySettledFusionExperience(
              character,
              pendingResult.preview,
            )
        : (character) => acceptNewSkill(character, pendingResult),
    ),
  }
}

export function resolvePendingRosterFusionBranch({
  branch,
  candidateBatch,
  pendingResult,
  roster,
}: ResolvePendingRosterFusionBranchOptions):
  ResolvePendingRosterFusionBranchResult {
  const validationResult = validatePendingFusionReferences(
    candidateBatch,
    pendingResult.preview,
    roster,
  )

  if (!validationResult.ok) {
    return validationResult
  }

  return {
    ok: true,
    roster: removeMaterialsAndUpdateMain(
      roster,
      pendingResult.preview,
      (character) => ({
        ...character,
        activeSkillId:
          pendingResult.settledMainCharacter.activeSkillId,
        activeSkillProgress: {
          ...pendingResult.settledMainCharacter
            .activeSkillProgress,
          branch,
        },
        passiveAbilityId:
          pendingResult.settledMainCharacter.passiveAbilityId,
        passiveAbilityProgress:
          pendingResult.settledMainCharacter
            .passiveAbilityProgress,
        lifetimeFusionExperienceReceived:
          pendingResult.settledMainCharacter
            .lifetimeFusionExperienceReceived,
      }),
    ),
  }
}
