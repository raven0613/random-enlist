export type CharacterRarityId = 'R' | 'SR' | 'SSR'

export interface CharacterRarityConfig {
  readonly id: CharacterRarityId
  readonly displayName: string
  readonly drawWeight: number
  readonly qualityIndex: number
  readonly displayColor: string
}

export interface CharacterRaritySystemConfig {
  readonly standardQualityIndex: number
  readonly standardStatBudget: number
  readonly budgetRounding: 'round'
}

export const CHARACTER_RARITIES = [
  {
    id: 'R',
    displayName: 'R',
    drawWeight: 84,
    qualityIndex: 93,
    displayColor: '#716858',
  },
  {
    id: 'SR',
    displayName: 'SR',
    drawWeight: 15,
    qualityIndex: 100,
    displayColor: '#276b73',
  },
  {
    id: 'SSR',
    displayName: 'SSR',
    drawWeight: 1,
    qualityIndex: 107,
    displayColor: '#a64b2a',
  },
] as const satisfies readonly CharacterRarityConfig[]

export const CHARACTER_RARITY_SYSTEM_CONFIG = {
  standardQualityIndex: 100,
  standardStatBudget: 60,
  budgetRounding: 'round',
} as const satisfies CharacterRaritySystemConfig
