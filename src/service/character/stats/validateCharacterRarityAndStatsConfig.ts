import type {
  CharacterRarityConfig,
  CharacterRaritySystemConfig,
} from '../../../configs/character/characterRarities.ts'
import type {
  CharacterStatConfigs,
} from '../../../configs/character/characterStats.ts'
import {
  calculateRarityStatBudget,
} from './calculateRarityStatBudget.ts'
import {
  canAllocateCharacterStatBudget,
} from './characterStatAllocation.ts'

interface CharacterRarityAndStatsConfig {
  readonly fixedMovementSpeed: number
  readonly rarities: readonly CharacterRarityConfig[]
  readonly raritySystem: CharacterRaritySystemConfig
  readonly statConfigs: CharacterStatConfigs
}

function assertFinitePositive(
  value: number,
  valueContext: string,
): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(
      `Invalid character config: ${valueContext} must be finite and positive`,
    )
  }
}

function validateRarities(
  rarities: readonly CharacterRarityConfig[],
): void {
  if (rarities.length === 0) {
    throw new Error('Invalid character config: rarity pool is empty')
  }

  const rarityIdentifiers = new Set<string>()

  for (const rarity of rarities) {
    if (rarityIdentifiers.has(rarity.id)) {
      throw new Error(
        `Invalid character config: duplicate rarity ID "${rarity.id}"`,
      )
    }

    rarityIdentifiers.add(rarity.id)
    assertFinitePositive(
      rarity.drawWeight,
      `${rarity.id} draw weight`,
    )
    assertFinitePositive(
      rarity.qualityIndex,
      `${rarity.id} quality index`,
    )

    if (rarity.displayName.trim().length === 0) {
      throw new Error(
        `Invalid character config: ${rarity.id} display name is empty`,
      )
    }

    if (rarity.displayColor.trim().length === 0) {
      throw new Error(
        `Invalid character config: ${rarity.id} display color is empty`,
      )
    }
  }
}

function validateStatConfigs(
  statConfigs: CharacterStatConfigs,
): void {
  for (const [statName, statConfig] of Object.entries(statConfigs)) {
    assertFinitePositive(statConfig.step, `${statName} step`)
    assertFinitePositive(
      statConfig.pointCost,
      `${statName} point cost`,
    )
    assertFinitePositive(
      statConfig.allocationWeight,
      `${statName} allocation weight`,
    )

    if (
      !Number.isFinite(statConfig.base)
      || !Number.isFinite(statConfig.max)
      || statConfig.base > statConfig.max
    ) {
      throw new Error(
        `Invalid character config: ${statName} base must be finite and not exceed max`,
      )
    }

    if (!Number.isSafeInteger(statConfig.pointCost)) {
      throw new Error(
        `Invalid character config: ${statName} point cost must be a safe integer`,
      )
    }

    const unroundedSteps =
      (statConfig.max - statConfig.base) / statConfig.step

    if (
      Math.abs(unroundedSteps - Math.round(unroundedSteps))
      >= Number.EPSILON * 10
    ) {
      throw new Error(
        `Invalid character config: ${statName} max is unreachable from base using step`,
      )
    }
  }
}

export function validateCharacterRarityAndStatsConfig({
  fixedMovementSpeed,
  rarities,
  raritySystem,
  statConfigs,
}: CharacterRarityAndStatsConfig): void {
  assertFinitePositive(
    fixedMovementSpeed,
    'fixed movement speed',
  )
  assertFinitePositive(
    raritySystem.standardQualityIndex,
    'standard quality index',
  )
  assertFinitePositive(
    raritySystem.standardStatBudget,
    'standard stat budget',
  )

  if (!Number.isSafeInteger(raritySystem.standardStatBudget)) {
    throw new Error(
      'Invalid character config: standard stat budget must be a safe integer',
    )
  }

  validateRarities(rarities)
  validateStatConfigs(statConfigs)

  let previousBudget = -1

  for (const rarity of rarities) {
    const budget = calculateRarityStatBudget(rarity, raritySystem)

    if (budget <= previousBudget) {
      throw new Error(
        `Invalid character config: ${rarity.id} budget ${budget} must be greater than the preceding rarity budget ${previousBudget}`,
      )
    }

    if (!canAllocateCharacterStatBudget(budget, statConfigs)) {
      throw new Error(
        `Invalid character config: ${rarity.id} budget ${budget} has no complete stat allocation`,
      )
    }

    previousBudget = budget
  }
}
