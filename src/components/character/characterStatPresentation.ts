import type {
  CharacterStats,
} from '../../service/character/characterTypes.ts'

export interface CharacterStatPresentation {
  readonly id: 'health' | 'attack' | 'defense' | 'attacksPerSecond'
  readonly label: string
  readonly value: string
}

export function getCharacterStatPresentation(
  stats: CharacterStats,
): readonly CharacterStatPresentation[] {
  return [
    {
      id: 'health',
      label: '生命',
      value: String(stats.health),
    },
    {
      id: 'attack',
      label: '攻擊',
      value: String(stats.attack),
    },
    {
      id: 'defense',
      label: '防禦',
      value: String(stats.defense),
    },
    {
      id: 'attacksPerSecond',
      label: '攻速',
      value: `${stats.attacksPerSecond}/秒`,
    },
  ]
}
