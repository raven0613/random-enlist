import type {
  SaveDocumentV1,
} from '../../service/save/saveTypes.ts'
import type {
  SaveRevisionToken,
} from '../../service/save/storage/saveStorage.ts'

export function createRevisionToken(
  document: SaveDocumentV1,
): SaveRevisionToken {
  return {
    saveId: document.saveId,
    revision: document.revision,
  }
}

export function readRevisionToken(
  value: unknown,
): SaveRevisionToken | null {
  if (
    typeof value !== 'object'
    || value === null
    || Array.isArray(value)
  ) {
    return null
  }

  const record = value as Record<string, unknown>

  if (
    typeof record.saveId !== 'string'
    || typeof record.revision !== 'number'
    || !Number.isSafeInteger(record.revision)
  ) {
    return null
  }

  return {
    saveId: record.saveId,
    revision: record.revision,
  }
}

export function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
