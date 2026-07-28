import type {
  CharacterRarityConfig,
  CharacterRaritySystemConfig,
} from '../../../configs/character/characterRarities.ts'

export function calculateRarityStatBudget(
  rarity: CharacterRarityConfig,
  raritySystem: CharacterRaritySystemConfig,
): number {
  const unroundedBudget =
    raritySystem.standardStatBudget
    * rarity.qualityIndex
    / raritySystem.standardQualityIndex

  switch (raritySystem.budgetRounding) {
    case 'round':
      return Math.round(unroundedBudget)
  }
}
