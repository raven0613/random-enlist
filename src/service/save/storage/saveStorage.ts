import type {
  SaveDocumentV2,
} from '../saveTypes.ts'

export interface SaveRevisionToken {
  readonly saveId: string
  readonly revision: number
}

export type SaveStorageCommitResult =
  | {
      readonly ok: true
    }
  | {
      readonly ok: false
      readonly reason: 'revision_conflict'
    }

export interface SaveStorage {
  readonly loadActive: () => Promise<unknown | null>
  readonly loadPrevious: () => Promise<unknown | null>
  readonly loadQuarantine: () => Promise<unknown | null>
  readonly commit: (
    document: SaveDocumentV2,
    expectedRevision: SaveRevisionToken | null,
  ) => Promise<SaveStorageCommitResult>
  readonly replaceInvalidActive: (
    document: SaveDocumentV2,
    expectedRevision: SaveRevisionToken | null,
  ) => Promise<SaveStorageCommitResult>
  readonly resetAllRecords: (
    document: SaveDocumentV2,
    expectedRevision: SaveRevisionToken | null,
  ) => Promise<SaveStorageCommitResult>
  readonly recoverPrevious: () => Promise<boolean>
}
