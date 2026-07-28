export interface AllocatableCharacterStatConfig {
  readonly base: number
  readonly max: number
  readonly step: number
  readonly pointCost: number
  readonly allocationWeight: number
}

export const CHARACTER_ALLOCATABLE_STATS = {
  health: {
    base: 90,
    max: 120,
    step: 1,
    pointCost: 1,
    allocationWeight: 1,
  },
  attack: {
    base: 8,
    max: 14,
    step: 1,
    pointCost: 5,
    allocationWeight: 1,
  },
  defense: {
    base: 4,
    max: 9,
    step: 1,
    pointCost: 5,
    allocationWeight: 1,
  },
  attacksPerSecond: {
    base: 0.8,
    max: 1.2,
    step: 0.05,
    pointCost: 4,
    allocationWeight: 1,
  },
} as const satisfies Readonly<
  Record<string, AllocatableCharacterStatConfig>
>

export type AllocatableCharacterStatName =
  keyof typeof CHARACTER_ALLOCATABLE_STATS

export type CharacterStatConfigs = Readonly<
  Record<AllocatableCharacterStatName, AllocatableCharacterStatConfig>
>

export const PLAYER_CHARACTER_BASE_MOVEMENT_SPEED = 100
