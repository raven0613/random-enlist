import {
  migrateSaveDocument,
} from '../migrations/migrateSaveDocument.ts'
import {
  CURRENT_SAVE_SCHEMA_VERSION,
  SAVE_DOCUMENT_FORMAT,
} from '../saveTypes.ts'
import type {
  SaveDocumentV1,
  SaveValidationIssue,
  SaveValidationResult,
} from '../saveTypes.ts'
import {
  addSaveIssue,
  requireArrayField,
  requireFiniteNumberField,
  requireRecordField,
  requireStringField,
  validateJsonSafety,
} from './saveValidationHelpers.ts'
import {
  validateBattleSetup,
} from './validateBattleSetup.ts'
import {
  validateChampionSave,
} from './validateChampionSave.ts'
import {
  validateCharacterSave,
} from './validateCharacterSave.ts'
import {
  validateEconomy,
} from './validateEconomy.ts'
import {
  validateFusionPhase,
} from './validateFusionPhase.ts'
import {
  validateLevelProgress,
} from './validateLevelProgress.ts'
import {
  validateRoundPhases,
} from './validateRoundPhases.ts'
import {
  validateRoundReferences,
} from './validateRoundReferences.ts'
import type {
  SaveValidationDependencies,
} from './saveValidationTypes.ts'

function validateRoster(
  round: Record<string, unknown>,
  dependencies: SaveValidationDependencies,
  issues: SaveValidationIssue[],
): Set<string> {
  const roster = requireArrayField(
    round,
    'roster',
    'currentRound',
    issues,
  )
  const characterIds = new Set<string>()

  roster?.forEach((character, index) => {
    const characterId = validateCharacterSave(
      character,
      `currentRound.roster[${index}]`,
      dependencies,
      issues,
      'roster',
    )

    if (characterId === null) {
      return
    }

    if (characterIds.has(characterId)) {
      addSaveIssue(issues, {
        code: 'CHARACTER_ID_DUPLICATE',
        path: `currentRound.roster[${index}].id`,
        actualValue: characterId,
        expected: 'a unique character id',
      })
    }
    characterIds.add(characterId)
  })

  const capacity = requireFiniteNumberField(
    round,
    'rosterCapacity',
    'currentRound',
    issues,
    {
      integer: true,
      minimum: 0,
    },
  )

  if (
    roster !== null
    && capacity !== null
    && roster.length > capacity
  ) {
    addSaveIssue(issues, {
      code: 'ROSTER_CAPACITY_EXCEEDED',
      path: 'currentRound.roster',
      actualValue: roster.length,
      expected: `at most ${capacity} roster members`,
    })
  }

  if (
    capacity !== null
    && capacity !== dependencies.recruitmentConfig.initialRosterCapacity
  ) {
    addSaveIssue(issues, {
      code: 'ROSTER_CAPACITY_INVALID',
      path: 'currentRound.rosterCapacity',
      actualValue: capacity,
      expected:
        `the currently supported capacity ${dependencies.recruitmentConfig.initialRosterCapacity}`,
    })
  }

  return characterIds
}

function validateRoundScalars(
  round: Record<string, unknown>,
  issues: SaveValidationIssue[],
): void {
  const numberFields = [
    'roundSequence',
    'purchasedRecruitmentBatchCount',
  ] as const

  numberFields.forEach((field) => {
    requireFiniteNumberField(
      round,
      field,
      'currentRound',
      issues,
      {
        integer: true,
        minimum: 0,
      },
    )
  })

  const elapsedSeconds = requireFiniteNumberField(
    round,
    'roundElapsedSeconds',
    'currentRound',
    issues,
    {
      minimum: 0,
    },
  )

  if (
    elapsedSeconds !== null
    && elapsedSeconds > Number.MAX_SAFE_INTEGER
  ) {
    addSaveIssue(issues, {
      code: 'ROUND_TIME_INVALID',
      path: 'currentRound.roundElapsedSeconds',
      actualValue: elapsedSeconds,
      expected: `at most ${Number.MAX_SAFE_INTEGER} seconds`,
    })
  }

  const booleanFields = [
    'isFinalStageUnlocked',
    'isFinalMissionCompleted',
  ] as const

  booleanFields.forEach((field) => {
    if (typeof round[field] !== 'boolean') {
      addSaveIssue(issues, {
        code:
          round[field] === undefined
            ? 'SAVE_REQUIRED_FIELD_MISSING'
            : 'SAVE_FIELD_TYPE_INVALID',
        path: `currentRound.${field}`,
        actualValue: round[field],
        expected: 'a boolean',
      })
    }
  })
}

function validateContentVersions(
  candidate: Record<string, unknown>,
  dependencies: SaveValidationDependencies,
  issues: SaveValidationIssue[],
): void {
  const versions = requireRecordField(
    candidate,
    'contentVersions',
    '$',
    issues,
  )

  if (versions === null) {
    return
  }

  const levelRulesVersion = requireStringField(
    versions,
    'levelRulesVersion',
    'contentVersions',
    issues,
  )
  const championRulesVersion = requireFiniteNumberField(
    versions,
    'championRulesVersion',
    'contentVersions',
    issues,
    {
      integer: true,
      minimum: 0,
    },
  )

  if (
    levelRulesVersion !== null
    && levelRulesVersion
      !== dependencies.levelContent.rules.rulesVersion
  ) {
    addSaveIssue(issues, {
      code: 'LEVEL_RULES_VERSION_UNSUPPORTED',
      path: 'contentVersions.levelRulesVersion',
      actualValue: levelRulesVersion,
      expected:
        dependencies.levelContent.rules.rulesVersion,
    })
  }

  if (
    championRulesVersion !== null
    && championRulesVersion
      !== dependencies.championConfig.rulesVersion
  ) {
    addSaveIssue(issues, {
      code: 'CHAMPION_RULES_VERSION_UNSUPPORTED',
      path: 'contentVersions.championRulesVersion',
      actualValue: championRulesVersion,
      expected:
        `champion rules ${dependencies.championConfig.rulesVersion}`,
    })
  }
}

export function validateSaveDocument(
  input: unknown,
  dependencies: SaveValidationDependencies,
): SaveValidationResult {
  const migrationResult = migrateSaveDocument(input)

  if (!migrationResult.ok) {
    return migrationResult
  }

  const candidate = migrationResult.document
  const isLegacyAudit =
    migrationResult.sourceSchemaVersion === 0
    || (
      typeof candidate.currentRound.economyAudit === 'object'
      && candidate.currentRound.economyAudit !== null
      && !Array.isArray(
        candidate.currentRound.economyAudit,
      )
      && (
        candidate.currentRound.economyAudit as Record<
          string,
          unknown
        >
      ).legacyBaseline === true
    )
  const issues: SaveValidationIssue[] = []

  validateJsonSafety(candidate, issues)

  if (candidate.format !== SAVE_DOCUMENT_FORMAT) {
    addSaveIssue(issues, {
      code: 'SAVE_FORMAT_INVALID',
      path: 'format',
      actualValue: candidate.format,
      expected: SAVE_DOCUMENT_FORMAT,
    })
  }

  if (candidate.schemaVersion !== CURRENT_SAVE_SCHEMA_VERSION) {
    addSaveIssue(issues, {
      code: 'SAVE_SCHEMA_VERSION_UNSUPPORTED',
      path: 'schemaVersion',
      actualValue: candidate.schemaVersion,
      expected: `schema version ${CURRENT_SAVE_SCHEMA_VERSION}`,
    })
  }

  requireStringField(candidate, 'saveId', '$', issues)
  requireStringField(candidate, 'gameVersion', '$', issues)
  requireFiniteNumberField(candidate, 'revision', '$', issues, {
    integer: true,
    minimum: 0,
  })
  const createdAt = requireFiniteNumberField(
    candidate,
    'createdAtEpochMilliseconds',
    '$',
    issues,
    {
      integer: true,
      minimum: 0,
    },
  )
  const savedAt = requireFiniteNumberField(
    candidate,
    'savedAtEpochMilliseconds',
    '$',
    issues,
    {
      integer: true,
      minimum: 0,
    },
  )

  if (
    createdAt !== null
    && savedAt !== null
    && savedAt < createdAt
  ) {
    addSaveIssue(issues, {
      code: 'SAVE_TIMESTAMP_INVALID',
      path: 'savedAtEpochMilliseconds',
      actualValue: savedAt,
      expected:
        'a timestamp no earlier than createdAtEpochMilliseconds',
    })
  }
  validateContentVersions(candidate, dependencies, issues)
  validateChampionSave(candidate, dependencies, issues)

  const round = candidate.currentRound
  validateRoundScalars(round, issues)
  validateEconomy(
    round,
    dependencies,
    isLegacyAudit,
    issues,
  )
  const characterIds = validateRoster(
    round,
    dependencies,
    issues,
  )
  const references = validateRoundReferences(
    round,
    characterIds,
    dependencies.formationConfig,
    dependencies.levelContent,
    issues,
  )
  validateLevelProgress(
    round,
    dependencies.levelContent,
    isLegacyAudit,
    issues,
  )
  validateFusionPhase(
    round,
    dependencies,
    characterIds,
    issues,
  )
  validateBattleSetup(
    round,
    dependencies.battleConfig,
    dependencies.monsters,
    dependencies.levelContent.expeditionAbilities,
    issues,
  )
  validateRoundPhases(
    round,
    dependencies,
    references,
    issues,
  )

  const selectedStageId = round.selectedStageId
  if (
    selectedStageId !== null
    && (
      typeof selectedStageId !== 'string'
      || !references.stageIds.has(selectedStageId)
    )
  ) {
    addSaveIssue(issues, {
      code: 'SELECTED_STAGE_NOT_FOUND',
      path: 'currentRound.selectedStageId',
      actualValue: selectedStageId,
      expected: 'null or a generated stage id',
    })
  }

  const completedStageIds = requireArrayField(
    round,
    'completedStageIds',
    'currentRound',
    issues,
  )
  completedStageIds?.forEach((stageId, index) => {
    if (
      typeof stageId !== 'string'
      || !references.stageIds.has(stageId)
    ) {
      addSaveIssue(issues, {
        code: 'COMPLETED_STAGE_NOT_FOUND',
        path: `currentRound.completedStageIds[${index}]`,
        actualValue: stageId,
        expected: 'a generated stage id',
      })
    }
  })

  if (issues.some(({ severity }) => severity === 'error')) {
    return {
      ok: false,
      issues,
    }
  }

  return {
    ok: true,
    document: candidate as unknown as SaveDocumentV1,
    issues: [],
  }
}
