export interface CharacterStatRange {
  readonly min: number
  readonly max: number
  readonly step: number
}

export const CHARACTER_STAT_RANGES = {
  health: {
    min: 90,
    max: 120,
    step: 1,
  },
  attack: {
    min: 8,
    max: 14,
    step: 1,
  },
  defense: {
    min: 4,
    max: 9,
    step: 1,
  },
  attacksPerSecond: {
    min: 0.8,
    max: 1.2,
    step: 0.05,
  },
  movementSpeed: {
    min: 80,
    max: 110,
    step: 1,
  },
} as const satisfies Readonly<Record<string, CharacterStatRange>>

export type CharacterStatName = keyof typeof CHARACTER_STAT_RANGES
