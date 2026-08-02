import {
  migrateSaveDocument,
} from '../migrations/migrateSaveDocument.ts'
import {
  repairSaveDocument,
} from '../repair/repairSaveDocument.ts'
import {
  CURRENT_SAVE_SCHEMA_VERSION,
  SAVE_DOCUMENT_FORMAT,
} from '../saveTypes.ts'
import type {
  SaveDocument,
  SaveValidationIssue,
  SaveValidationResult,
} from '../saveTypes.ts'
import {
  addSaveIssue,
  isRecord,
  requireArrayField,
  requireFiniteNumberField,
  requireStringField,
  validateJsonSafety,
} from './saveValidationHelpers.ts'
import type {
  SaveValidationDependencies,
} from './saveValidationTypes.ts'

const NON_NEGATIVE_FIELD_NAMES = new Set([
  'activeSkillLevel',
  'attack',
  'attacksPerSecond',
  'completionMoney',
  'createdAtEpochMilliseconds',
  'defense',
  'experience',
  'health',
  'initialMoney',
  'level',
  'lifetimeFusionExperienceReceived',
  'money',
  'movementSpeed',
  'passiveAbilityLevel',
  'pendingLootMoney',
  'positionRatio',
  'positionX',
  'projectedExperienceRequiredForNextLevel',
  'recruitedAtRoundSeconds',
  'revision',
  'rosterCapacity',
  'roundElapsedSeconds',
  'roundSequence',
  'savedAtEpochMilliseconds',
  'settledLifetimeFusionExperienceReceived',
  'threatDepth',
])

function validateClearlyImpossibleNumbers(
  value: unknown,
  issues: SaveValidationIssue[],
  path = '',
  fieldName = '',
): void {
  if (typeof value === 'number') {
    if (
      NON_NEGATIVE_FIELD_NAMES.has(fieldName)
      && value < 0
    ) {
      addSaveIssue(issues, {
        code: 'SAVE_NUMBER_NEGATIVE',
        path,
        actualValue: value,
        expected: 'a non-negative number',
      })
    }
    return
  }

  if (Array.isArray(value)) {
    value.forEach((entry, index) => {
      validateClearlyImpossibleNumbers(
        entry,
        issues,
        `${path}[${index}]`,
      )
    })
    return
  }

  if (!isRecord(value)) {
    return
  }

  Object.entries(value).forEach(([key, entry]) => {
    const entryPath = path.length === 0
      ? key
      : `${path}.${key}`

    validateClearlyImpossibleNumbers(
      entry,
      issues,
      entryPath,
      key,
    )
  })
}

function validateUniqueIds(
  values: readonly unknown[],
  path: string,
  issues: SaveValidationIssue[],
  key = 'id',
): Set<string> {
  const identifiers = new Set<string>()

  values.forEach((value, index) => {
    if (!isRecord(value) || typeof value[key] !== 'string') {
      return
    }

    const identifier = value[key]

    if (identifiers.has(identifier)) {
      addSaveIssue(issues, {
        code: 'SAVE_PRIMARY_ID_DUPLICATE',
        path: `${path}[${index}].${key}`,
        actualValue: identifier,
        expected: 'a unique primary identifier',
      })
    }

    identifiers.add(identifier)
  })

  return identifiers
}

function validateStageIdentifiers(
  stage: unknown,
  path: string,
  issues: SaveValidationIssue[],
): void {
  if (!isRecord(stage) || !Array.isArray(stage.encounters)) {
    return
  }

  validateUniqueIds(
    stage.encounters,
    `${path}.encounters`,
    issues,
    'nodeId',
  )
}

function validatePrimaryIdentifiers(
  round: Record<string, unknown>,
  candidate: Record<string, unknown>,
  issues: SaveValidationIssue[],
): void {
  if (Array.isArray(round.roster)) {
    validateUniqueIds(
      round.roster,
      'currentRound.roster',
      issues,
    )
  }

  if (Array.isArray(round.formationTemplates)) {
    validateUniqueIds(
      round.formationTemplates,
      'currentRound.formationTemplates',
      issues,
    )
  }

  if (
    isRecord(round.recruitmentPhase)
    && isRecord(round.recruitmentPhase.batch)
    && Array.isArray(round.recruitmentPhase.batch.candidates)
  ) {
    validateUniqueIds(
      round.recruitmentPhase.batch.candidates,
      'currentRound.recruitmentPhase.batch.candidates',
      issues,
    )
  }

  if (isRecord(round.roundMap)) {
    const sideStages = Array.isArray(round.roundMap.sideStages)
      ? round.roundMap.sideStages
      : []
    const stages = [
      ...sideStages,
      round.roundMap.finalStage,
    ]

    validateUniqueIds(
      stages,
      'currentRound.roundMap.stages',
      issues,
      'blueprintId',
    )
    sideStages.forEach((stage, index) => {
      validateStageIdentifiers(
        stage,
        `currentRound.roundMap.sideStages[${index}]`,
        issues,
      )
    })
    validateStageIdentifiers(
      round.roundMap.finalStage,
      'currentRound.roundMap.finalStage',
      issues,
    )
  }

  if (
    isRecord(candidate.champion)
    && Array.isArray(candidate.champion.members)
  ) {
    validateUniqueIds(
      candidate.champion.members,
      'champion.members',
      issues,
    )
  }
}

function validateRootFields(
  candidate: Record<string, unknown>,
  issues: SaveValidationIssue[],
): void {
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
}

function validateRoundFields(
  round: Record<string, unknown>,
  issues: SaveValidationIssue[],
): void {
  const integerFields = [
    'roundSequence',
    'rosterCapacity',
    'purchasedRecruitmentBatchCount',
  ] as const

  integerFields.forEach((field) => {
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
  requireFiniteNumberField(
    round,
    'money',
    'currentRound',
    issues,
    {
      minimum: 0,
    },
  )
  requireFiniteNumberField(
    round,
    'roundElapsedSeconds',
    'currentRound',
    issues,
    {
      minimum: 0,
    },
  )
  requireArrayField(round, 'roster', 'currentRound', issues)
  requireArrayField(
    round,
    'formationTemplates',
    'currentRound',
    issues,
  )
  requireArrayField(
    round,
    'completedStageIds',
    'currentRound',
    issues,
  )

  if (isRecord(round.activeExpedition)) {
    requireFiniteNumberField(
      round.activeExpedition,
      'pendingLootMoney',
      'currentRound.activeExpedition',
      issues,
      {
        integer: true,
        minimum: 0,
      },
    )
  }
}

export function validateSaveDocument(
  input: unknown,
  dependencies: SaveValidationDependencies,
): SaveValidationResult {
  const safetyIssues: SaveValidationIssue[] = []
  validateJsonSafety(input, safetyIssues)

  if (safetyIssues.length > 0) {
    return {
      ok: false,
      issues: safetyIssues,
    }
  }

  const migrationResult = migrateSaveDocument(
    input,
    dependencies,
  )

  if (!migrationResult.ok) {
    return migrationResult
  }

  const repairResult = repairSaveDocument(
    migrationResult.document,
    dependencies,
  )
  const candidate = repairResult.document
  const issues: SaveValidationIssue[] = []

  validateRootFields(candidate, issues)
  validateRoundFields(candidate.currentRound, issues)
  validateClearlyImpossibleNumbers(candidate, issues)
  validatePrimaryIdentifiers(
    candidate.currentRound,
    candidate,
    issues,
  )

  if (issues.length > 0) {
    return {
      ok: false,
      issues,
    }
  }

  const schemaRepair =
    migrationResult.sourceSchemaVersion
      === CURRENT_SAVE_SCHEMA_VERSION
      ? []
      : [{
          path: 'schemaVersion',
          source: 'migration' as const,
          effect:
            `由 schema ${migrationResult.sourceSchemaVersion}`
            + ` 逐版升級至 ${CURRENT_SAVE_SCHEMA_VERSION}`,
          valueSummary: String(CURRENT_SAVE_SCHEMA_VERSION),
        }]

  return {
    ok: true,
    document: candidate as unknown as SaveDocument,
    issues: [],
    repairs: [
      ...schemaRepair,
      ...migrationResult.repairs,
      ...repairResult.repairs,
    ],
  }
}
