import type {
  ChampionSnapshot,
} from '../champion/championTypes.ts'
import {
  CURRENT_SAVE_SCHEMA_VERSION,
  SAVE_DOCUMENT_FORMAT,
} from './saveTypes.ts'
import type {
  RoundSaveDataV2,
  SaveDocumentV2,
} from './saveTypes.ts'

export function createSaveDocumentV2({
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
  readonly currentRound: RoundSaveDataV2
  readonly gameVersion: string
  readonly revision: number
  readonly saveId: string
  readonly savedAtEpochMilliseconds: number
}): SaveDocumentV2 {
  return {
    format: SAVE_DOCUMENT_FORMAT,
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    saveId,
    revision,
    createdAtEpochMilliseconds,
    savedAtEpochMilliseconds,
    gameVersion,
    contentVersions: {
      levelRulesVersion: currentRound.roundMap.rulesVersion,
      championRulesVersion: champion.rulesVersion,
    },
    champion,
    currentRound,
  }
}
