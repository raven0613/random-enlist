import {
  createSaveDocument,
} from '../../service/save/createSaveDocument.ts'
import type {
  SaveDocument,
} from '../../service/save/saveTypes.ts'
import type {
  SaveRevisionToken,
  SaveStorage,
} from '../../service/save/storage/saveStorage.ts'
import {
  getErrorMessage,
} from './saveControllerHelpers.ts'

type ResetAllSaveRecordsResult =
  | {
      readonly ok: true
      readonly document: SaveDocument
    }
  | {
      readonly ok: false
      readonly message: string
      readonly reason: 'revision_conflict' | 'storage_error'
    }

export async function resetAllSaveRecords({
  createFreshSaveData,
  expectedRevision,
  gameVersion,
  now,
  saveIdFactory,
  storage,
}: {
  readonly createFreshSaveData: () => {
    readonly champion: SaveDocument['champion']
    readonly currentRound: SaveDocument['currentRound']
  }
  readonly expectedRevision: SaveRevisionToken | null
  readonly gameVersion: string
  readonly now: () => number
  readonly saveIdFactory: () => string
  readonly storage: SaveStorage
}): Promise<ResetAllSaveRecordsResult> {
  try {
    const freshSaveData = createFreshSaveData()
    const currentTime = now()
    const document = createSaveDocument({
      champion: freshSaveData.champion,
      createdAtEpochMilliseconds: currentTime,
      currentRound: freshSaveData.currentRound,
      gameVersion,
      revision: 0,
      saveId: saveIdFactory(),
      savedAtEpochMilliseconds: currentTime,
    })
    const result = await storage.resetAllRecords(
      document,
      expectedRevision,
    )

    return result.ok
      ? {
          ok: true,
          document,
        }
      : {
          ok: false,
          message:
            'Reset stopped because the active save changed in another tab',
          reason: 'revision_conflict',
        }
  } catch (error: unknown) {
    return {
      ok: false,
      message: getErrorMessage(error),
      reason: 'storage_error',
    }
  }
}
