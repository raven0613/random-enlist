import type {
  SaveValidationIssue,
} from '../saveTypes.ts'

const MAXIMUM_REPORTED_STRING_LENGTH = 160
const MAXIMUM_FIELD_STRING_LENGTH = 500
const MAXIMUM_REPORTED_ISSUES = 500
const MAXIMUM_VALIDATION_DEPTH = 40
const MAXIMUM_COLLECTION_LENGTH = 20_000
const UNSAFE_OBJECT_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
])

export function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === 'object'
    && value !== null
    && !Array.isArray(value)
}

export function summarizeActualValue(
  value: unknown,
): unknown {
  if (typeof value === 'string') {
    return value.length <= MAXIMUM_REPORTED_STRING_LENGTH
      ? value
      : `${value.slice(0, MAXIMUM_REPORTED_STRING_LENGTH)}…`
  }

  if (Array.isArray(value)) {
    return `[array length=${value.length}]`
  }

  if (isRecord(value)) {
    return `[object keys=${Object.keys(value).length}]`
  }

  return value
}

export function addSaveIssue(
  issues: SaveValidationIssue[],
  {
    actualValue,
    code,
    expected,
    path,
    severity = 'error',
  }: Omit<SaveValidationIssue, 'actualValue' | 'severity'> & {
    readonly actualValue?: unknown
    readonly severity?: SaveValidationIssue['severity']
  },
): void {
  if (issues.length >= MAXIMUM_REPORTED_ISSUES) {
    return
  }

  issues.push({
    severity,
    code,
    path,
    actualValue: summarizeActualValue(actualValue),
    expected,
  })
}

export function requireRecordField(
  record: Record<string, unknown>,
  key: string,
  path: string,
  issues: SaveValidationIssue[],
): Record<string, unknown> | null {
  const value = record[key]

  if (!isRecord(value)) {
    addSaveIssue(issues, {
      code:
        value === undefined
          ? 'SAVE_REQUIRED_FIELD_MISSING'
          : 'SAVE_FIELD_TYPE_INVALID',
      path: `${path}.${key}`,
      actualValue: value,
      expected: 'an object',
    })
    return null
  }

  return value
}

export function requireArrayField(
  record: Record<string, unknown>,
  key: string,
  path: string,
  issues: SaveValidationIssue[],
): readonly unknown[] | null {
  const value = record[key]

  if (!Array.isArray(value)) {
    addSaveIssue(issues, {
      code:
        value === undefined
          ? 'SAVE_REQUIRED_FIELD_MISSING'
          : 'SAVE_FIELD_TYPE_INVALID',
      path: `${path}.${key}`,
      actualValue: value,
      expected: 'an array',
    })
    return null
  }

  return value
}

export function requireStringField(
  record: Record<string, unknown>,
  key: string,
  path: string,
  issues: SaveValidationIssue[],
): string | null {
  const value = record[key]

  if (
    typeof value !== 'string'
    || value.length === 0
    || value.length > MAXIMUM_FIELD_STRING_LENGTH
  ) {
    addSaveIssue(issues, {
      code:
        value === undefined
          ? 'SAVE_REQUIRED_FIELD_MISSING'
          : 'SAVE_FIELD_TYPE_INVALID',
      path: `${path}.${key}`,
      actualValue: value,
      expected:
        `a non-empty string no longer than ${MAXIMUM_FIELD_STRING_LENGTH} characters`,
    })
    return null
  }

  return value
}

export function requireFiniteNumberField(
  record: Record<string, unknown>,
  key: string,
  path: string,
  issues: SaveValidationIssue[],
  {
    integer = false,
    minimum,
  }: {
    readonly integer?: boolean
    readonly minimum?: number
  } = {},
): number | null {
  const value = record[key]
  const isValidNumber =
    typeof value === 'number'
    && Number.isFinite(value)
    && (!integer || Number.isSafeInteger(value))
    && (minimum === undefined || value >= minimum)

  if (!isValidNumber) {
    addSaveIssue(issues, {
      code:
        value === undefined
          ? 'SAVE_REQUIRED_FIELD_MISSING'
          : 'SAVE_NUMBER_INVALID',
      path: `${path}.${key}`,
      actualValue: value,
      expected: [
        'a finite',
        integer ? ' safe integer' : ' number',
        minimum === undefined ? '' : ` at least ${minimum}`,
      ].join(''),
    })
    return null
  }

  return value
}

export function validateJsonSafety(
  value: unknown,
  issues: SaveValidationIssue[],
  path = '$',
  depth = 0,
): void {
  if (depth > MAXIMUM_VALIDATION_DEPTH) {
    addSaveIssue(issues, {
      code: 'SAVE_STRUCTURE_TOO_DEEP',
      path,
      actualValue: depth,
      expected: `at most ${MAXIMUM_VALIDATION_DEPTH} nested levels`,
    })
    return
  }

  if (
    value === null
    || typeof value === 'boolean'
  ) {
    return
  }

  if (typeof value === 'string') {
    if (value.length > MAXIMUM_FIELD_STRING_LENGTH) {
      addSaveIssue(issues, {
        code: 'SAVE_STRING_TOO_LONG',
        path,
        actualValue: value,
        expected:
          `at most ${MAXIMUM_FIELD_STRING_LENGTH} characters`,
      })
    }
    return
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      addSaveIssue(issues, {
        code: 'SAVE_NUMBER_INVALID',
        path,
        actualValue: value,
        expected: 'a finite number',
      })
    }
    return
  }

  if (Array.isArray(value)) {
    if (value.length > MAXIMUM_COLLECTION_LENGTH) {
      addSaveIssue(issues, {
        code: 'SAVE_COLLECTION_TOO_LARGE',
        path,
        actualValue: value,
        expected: `at most ${MAXIMUM_COLLECTION_LENGTH} entries`,
      })
      return
    }

    value.forEach((entry, index) => {
      validateJsonSafety(
        entry,
        issues,
        `${path}[${index}]`,
        depth + 1,
      )
    })
    return
  }

  if (isRecord(value)) {
    const entries = Object.entries(value)

    if (entries.length > MAXIMUM_COLLECTION_LENGTH) {
      addSaveIssue(issues, {
        code: 'SAVE_COLLECTION_TOO_LARGE',
        path,
        actualValue: value,
        expected: `at most ${MAXIMUM_COLLECTION_LENGTH} keys`,
      })
      return
    }

    entries.forEach(([key, entry]) => {
      if (UNSAFE_OBJECT_KEYS.has(key)) {
        addSaveIssue(issues, {
          code: 'SAVE_OBJECT_KEY_UNSAFE',
          path: `${path}.${key}`,
          actualValue: key,
          expected: 'a safe JSON object key',
        })
        return
      }

      validateJsonSafety(
        entry,
        issues,
        `${path}.${key}`,
        depth + 1,
      )
    })
    return
  }

  addSaveIssue(issues, {
    code: 'SAVE_VALUE_NOT_SERIALIZABLE',
    path,
    actualValue: value,
    expected: 'a JSON-compatible value',
  })
}
