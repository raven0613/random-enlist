import type {
  ChampionSnapshot,
} from '../champion/championTypes.ts'
import {
  CURRENT_SAVE_SCHEMA_VERSION,
  SAVE_DOCUMENT_FORMAT,
} from './saveTypes.ts'
import type {
  RoundSaveData,
  SaveDocument,
} from './saveTypes.ts'

export function createSaveDocument({
  champion,
  createdAtEpochMilliseconds,
  currentRound,
  gameVersion,
  revision,
  saveId,
  savedAtEpochMilliseconds,
}: {
  readonly champion: ChampionSnapshot
  readonly createdAtEpochMilliseconds: number
  readonly currentRound: RoundSaveData
  readonly gameVersion: string
  readonly revision: number
  readonly saveId: string
  readonly savedAtEpochMilliseconds: number
}): SaveDocument {
  return {
    format: SAVE_DOCUMENT_FORMAT,
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    saveId,
    revision,
    createdAtEpochMilliseconds,
    savedAtEpochMilliseconds,
    gameVersion,
    champion,
    currentRound,
  }
}
