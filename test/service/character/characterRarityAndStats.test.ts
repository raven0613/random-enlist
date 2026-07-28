import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CHARACTER_RARITIES,
  CHARACTER_RARITY_SYSTEM_CONFIG,
} from '../../../src/configs/character/characterRarities.ts'
import {
  CHARACTER_ALLOCATABLE_STATS,
  PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
} from '../../../src/configs/character/characterStats.ts'
import {
  allocateCharacterStats,
  calculateCharacterStatInvestment,
} from '../../../src/service/character/stats/characterStatAllocation.ts'
import {
  calculateRarityStatBudget,
} from '../../../src/service/character/stats/calculateRarityStatBudget.ts'
import {
  validateCharacterRarityAndStatsConfig,
} from '../../../src/service/character/stats/validateCharacterRarityAndStatsConfig.ts'
import {
  selectCharacterRarity,
} from '../../../src/service/character/selectCharacterRarity.ts'
import type {
  RandomSource,
} from '../../../src/service/character/characterTypes.ts'

function createConstantRandomSource(value: number): RandomSource {
  return () => value
}

test('selects every configured rarity from its weighted interval', () => {
  const totalWeight = CHARACTER_RARITIES.reduce(
    (total, rarity) => total + rarity.drawWeight,
    0,
  )
  let precedingWeight = 0

  for (const rarity of CHARACTER_RARITIES) {
    const intervalMidpoint =
      (precedingWeight + rarity.drawWeight / 2) / totalWeight

    assert.equal(
      selectCharacterRarity(
        CHARACTER_RARITIES,
        createConstantRandomSource(intervalMidpoint),
      ),
      rarity,
    )
    precedingWeight += rarity.drawWeight
  }
})

test('includes the first and last legal random boundaries', () => {
  assert.equal(
    selectCharacterRarity(
      CHARACTER_RARITIES,
      createConstantRandomSource(0),
    ),
    CHARACTER_RARITIES[0],
  )
  assert.equal(
    selectCharacterRarity(
      CHARACTER_RARITIES,
      createConstantRandomSource(1 - Number.EPSILON),
    ),
    CHARACTER_RARITIES.at(-1),
  )
})

test('derives every rarity budget from the shared config formula', () => {
  for (const rarity of CHARACTER_RARITIES) {
    const unroundedBudget =
      CHARACTER_RARITY_SYSTEM_CONFIG.standardStatBudget
      * rarity.qualityIndex
      / CHARACTER_RARITY_SYSTEM_CONFIG.standardQualityIndex

    assert.equal(
      calculateRarityStatBudget(
        rarity,
        CHARACTER_RARITY_SYSTEM_CONFIG,
      ),
      Math.round(unroundedBudget),
    )
  }
})

test('fully spends every rarity budget on reachable stat steps', () => {
  for (const [rarityIndex, rarity] of CHARACTER_RARITIES.entries()) {
    const budget = calculateRarityStatBudget(
      rarity,
      CHARACTER_RARITY_SYSTEM_CONFIG,
    )
    const stats = allocateCharacterStats({
      budget,
      fixedMovementSpeed: PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
      randomSource: createConstantRandomSource(
        (rarityIndex + 1) / (CHARACTER_RARITIES.length + 1),
      ),
      statConfigs: CHARACTER_ALLOCATABLE_STATS,
    })
    const investment = calculateCharacterStatInvestment(
      stats,
      CHARACTER_ALLOCATABLE_STATS,
    )

    assert.equal(investment.total, budget)
    assert.equal(
      stats.movementSpeed,
      PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
    )

    for (const [statName, statConfig] of Object.entries(
      CHARACTER_ALLOCATABLE_STATS,
    )) {
      const typedStatName =
        statName as keyof typeof CHARACTER_ALLOCATABLE_STATS
      const statValue = stats[typedStatName]
      const allocatedSteps =
        (statValue - statConfig.base) / statConfig.step

      assert.ok(statValue >= statConfig.base)
      assert.ok(statValue <= statConfig.max)
      assert.ok(
        Math.abs(allocatedSteps - Math.round(allocatedSteps))
        < Number.EPSILON * 10,
      )
    }
  }
})

test('allows a focused R stat to exceed the same stat on an SSR', () => {
  const lowestRarity = CHARACTER_RARITIES[0]
  const highestRarity = CHARACTER_RARITIES.at(-1)

  assert.ok(lowestRarity)
  assert.ok(highestRarity)

  const focusedLowRarityStats = allocateCharacterStats({
    budget: calculateRarityStatBudget(
      lowestRarity,
      CHARACTER_RARITY_SYSTEM_CONFIG,
    ),
    fixedMovementSpeed: PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
    randomSource: createConstantRandomSource(0),
    statConfigs: CHARACTER_ALLOCATABLE_STATS,
  })
  const alternateLowRarityStats = allocateCharacterStats({
    budget: calculateRarityStatBudget(
      lowestRarity,
      CHARACTER_RARITY_SYSTEM_CONFIG,
    ),
    fixedMovementSpeed: PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
    randomSource: createConstantRandomSource(
      1 - Number.EPSILON,
    ),
    statConfigs: CHARACTER_ALLOCATABLE_STATS,
  })
  const differentlyFocusedHighRarityStats = allocateCharacterStats({
    budget: calculateRarityStatBudget(
      highestRarity,
      CHARACTER_RARITY_SYSTEM_CONFIG,
    ),
    fixedMovementSpeed: PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
    randomSource: createConstantRandomSource(1 - Number.EPSILON),
    statConfigs: CHARACTER_ALLOCATABLE_STATS,
  })

  assert.notDeepEqual(
    focusedLowRarityStats,
    alternateLowRarityStats,
  )
  assert.ok(
    focusedLowRarityStats.health
    > differentlyFocusedHighRarityStats.health,
  )
})

test('rejects invalid stat costs with the affected stat name', () => {
  assert.throws(
    () => validateCharacterRarityAndStatsConfig({
      fixedMovementSpeed: PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
      rarities: CHARACTER_RARITIES,
      raritySystem: CHARACTER_RARITY_SYSTEM_CONFIG,
      statConfigs: {
        ...CHARACTER_ALLOCATABLE_STATS,
        attack: {
          ...CHARACTER_ALLOCATABLE_STATS.attack,
          pointCost: 0,
        },
      },
    }),
    /attack.*point cost/i,
  )
})

test('rejects a non-positive fixed movement speed with context', () => {
  assert.throws(
    () => validateCharacterRarityAndStatsConfig({
      fixedMovementSpeed: 0,
      rarities: CHARACTER_RARITIES,
      raritySystem: CHARACTER_RARITY_SYSTEM_CONFIG,
      statConfigs: CHARACTER_ALLOCATABLE_STATS,
    }),
    /fixed movement speed/i,
  )
})
