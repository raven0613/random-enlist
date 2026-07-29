import {
  CURRENT_SAVE_SCHEMA_VERSION,
} from '../saveTypes.ts'
import type {
  MigratedSaveCandidateV1,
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

  const schemaVersion = input.schemaVersion

  if (
    schemaVersion !== 0
    && schemaVersion !== CURRENT_SAVE_SCHEMA_VERSION
  ) {
    return createMigrationFailure(
      'SAVE_SCHEMA_VERSION_UNSUPPORTED',
      schemaVersion,
      `schema version 0 through ${CURRENT_SAVE_SCHEMA_VERSION}`,
    )
  }

  if (!isRecord(input.currentRound)) {
    return {
      ok: false,
      issues: [
        {
          severity: 'error',
          code: 'SAVE_REQUIRED_FIELD_MISSING',
          path: 'currentRound',
          actualValue: input.currentRound,
          expected: 'a current round object',
        },
      ],
    }
  }

  if (schemaVersion === CURRENT_SAVE_SCHEMA_VERSION) {
    return {
      ok: true,
      sourceSchemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
      document: {
        ...input,
        schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
        currentRound: input.currentRound,
      },
      issues: [],
    }
  }

  const legacyMoney = input.currentRound.money

  if (
    typeof legacyMoney !== 'number'
    || !Number.isFinite(legacyMoney)
    || legacyMoney < 0
  ) {
    return {
      ok: false,
      issues: [
        {
          severity: 'error',
          code: 'SAVE_MIGRATION_SOURCE_INVALID',
          path: 'currentRound.money',
          actualValue: legacyMoney,
          expected: 'a finite non-negative legacy balance',
        },
      ],
    }
  }

  return {
    ok: true,
    sourceSchemaVersion: 0,
    document: {
      ...input,
      schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
      currentRound: {
        ...input.currentRound,
        economyAudit: {
          initialMoney: legacyMoney,
          duesIncome: 0,
          stageRewardIncome: 0,
          recruitmentSpending: 0,
          legacyBaseline: true,
        },
      },
    },
    issues: [],
  }
}
