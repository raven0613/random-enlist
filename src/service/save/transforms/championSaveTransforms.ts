import type {
  ChampionConfig,
} from '../../../configs/champion/championConfig.ts'
import {
  createDefaultChampionSnapshot,
} from '../../champion/championBattle.ts'
import type {
  ChampionSnapshot,
} from '../../champion/championTypes.ts'
import type {
  SavedChampion,
  SavedDefaultChampion,
} from '../saveTypes.ts'

function isDefaultChampion(
  champion: ChampionSnapshot,
  config: ChampionConfig,
): boolean {
  return champion.id === config.defaultChampion.id
}

export function createSavedChampion(
  champion: ChampionSnapshot,
  config: ChampionConfig,
): SavedChampion {
  if (!isDefaultChampion(champion, config)) {
    return champion
  }

  return {
    source: 'default',
    definitionId: config.defaultChampion.id,
    rulesVersion: config.rulesVersion,
    createdRoundSequence: champion.createdRoundSequence,
    roundsDefended: champion.roundsDefended,
  }
}

function isSavedDefaultChampion(
  champion: SavedChampion,
): champion is SavedDefaultChampion {
  return 'source' in champion
    && champion.source === 'default'
}

export function hydrateSavedChampion(
  champion: SavedChampion,
  configs: Readonly<Record<number, ChampionConfig>>,
  currentConfig: ChampionConfig,
): ChampionSnapshot {
  if (!isSavedDefaultChampion(champion)) {
    return champion
  }

  const config = configs[champion.rulesVersion]
    ?? currentConfig
  const snapshot = createDefaultChampionSnapshot(config)

  return {
    ...snapshot,
    createdRoundSequence: champion.createdRoundSequence,
    roundsDefended: champion.roundsDefended,
  }
}
