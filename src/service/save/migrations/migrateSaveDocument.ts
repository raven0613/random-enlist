import {
  CURRENT_SAVE_SCHEMA_VERSION,
} from '../saveTypes.ts'
import type {
  MigratedSaveCandidateV2,
  SaveMigrationResult,
} from '../saveTypes.ts'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object'
    && value !== null
    && !Array.isArray(value)
}

function createMigrationFailure(
  code: string,
  actualValue: unknown,
  expected: string,
): SaveMigrationResult {
  return {
    ok: false,
    issues: [
      {
        severity: 'error',
        code,
        path: 'schemaVersion',
        actualValue,
        expected,
      },
    ],
  }
}

export function migrateSaveDocument(
  input: unknown,
): SaveMigrationResult {
  if (!isRecord(input)) {
    return createMigrationFailure(
      'SAVE_DOCUMENT_INVALID',
      input,
      'a save document object',
    )
  }

  const hasSchemaVersion = Object.prototype.hasOwnProperty.call(
    input,
    'schemaVersion',
  )
  const schemaVersion = hasSchemaVersion
    ? input.schemaVersion
    : 0

  if (schemaVersion !== 0 && schemaVersion !== 1
    && schemaVersion !== CURRENT_SAVE_SCHEMA_VERSION) {
    return createMigrationFailure(
      'SAVE_SCHEMA_VERSION_UNSUPPORTED',
      schemaVersion,
      `schema version 0 through ${CURRENT_SAVE_SCHEMA_VERSION}`,
    )
  }

  if (
    Object.prototype.hasOwnProperty.call(input, 'currentRound')
    && !isRecord(input.currentRound)
  ) {
    return {
      ok: false,
      issues: [
        {
          severity: 'error',
          code: 'SAVE_FIELD_TYPE_INVALID',
          path: 'currentRound',
          actualValue: input.currentRound,
          expected: 'a current round object',
        },
      ],
    }
  }

  const currentRound: Record<string, unknown> = isRecord(
    input.currentRound,
  )
    ? { ...input.currentRound }
    : {}

  if (schemaVersion === 0) {
    const legacyMoney = currentRound.money

    if (
      !Object.prototype.hasOwnProperty.call(
        currentRound,
        'economyAudit',
      )
      && typeof legacyMoney === 'number'
      && Number.isFinite(legacyMoney)
      && legacyMoney >= 0
    ) {
      currentRound.economyAudit = {
        initialMoney: legacyMoney,
        duesIncome: 0,
        stageRewardIncome: 0,
        recruitmentSpending: 0,
        legacyBaseline: true,
      }
    }
  }

  if (
    schemaVersion < 2
    && !Object.prototype.hasOwnProperty.call(
      currentRound,
      'nextChampionCandidate',
    )
  ) {
    currentRound.nextChampionCandidate = null
  }

  return {
    ok: true,
    sourceSchemaVersion: schemaVersion,
    document: {
      ...input,
      schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
      currentRound,
    } as MigratedSaveCandidateV2,
    issues: [],
  }
}
