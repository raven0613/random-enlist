import type {
  CharacterRarityConfig,
} from '../../configs/character/characterRarities.ts'
import {
  selectWeightedCharacterItem,
} from './characterRandom.ts'
import type {
  RandomSource,
} from './characterTypes.ts'

export function selectCharacterRarity(
  rarities: readonly CharacterRarityConfig[],
  randomSource: RandomSource,
): CharacterRarityConfig {
  return selectWeightedCharacterItem(
    rarities,
    ({ drawWeight }) => drawWeight,
    randomSource,
    'rarity',
  )
}
