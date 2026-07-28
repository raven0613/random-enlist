import type {
  AllocatableCharacterStatName,
  CharacterStatConfigs,
} from '../../../configs/character/characterStats.ts'
import {
  selectWeightedCharacterItem,
} from '../characterRandom.ts'
import type {
  CharacterStats,
  RandomSource,
} from '../characterTypes.ts'

export const ALLOCATABLE_CHARACTER_STAT_NAMES = [
  'health',
  'attack',
  'defense',
  'attacksPerSecond',
] as const satisfies readonly AllocatableCharacterStatName[]

type AllocatedStepCounts = Record<AllocatableCharacterStatName, number>

interface AllocateCharacterStatsOptions {
  readonly budget: number
  readonly fixedMovementSpeed: number
  readonly randomSource: RandomSource
  readonly statConfigs: CharacterStatConfigs
}

export interface CharacterStatInvestment {
  readonly byStat: Readonly<
    Record<AllocatableCharacterStatName, number>
  >
  readonly total: number
}

function getMaximumStepCounts(
  statConfigs: CharacterStatConfigs,
): AllocatedStepCounts {
  return Object.fromEntries(
    ALLOCATABLE_CHARACTER_STAT_NAMES.map((statName) => {
      const statConfig = statConfigs[statName]
      return [
        statName,
        Math.round(
          (statConfig.max - statConfig.base) / statConfig.step,
        ),
      ]
    }),
  ) as AllocatedStepCounts
}

function createEmptyStepCounts(): AllocatedStepCounts {
  return {
    health: 0,
    attack: 0,
    defense: 0,
    attacksPerSecond: 0,
  }
}

function canSpendRemainingBudget(
  remainingBudget: number,
  remainingSteps: AllocatedStepCounts,
  statConfigs: CharacterStatConfigs,
  memo: Map<string, boolean>,
): boolean {
  if (remainingBudget === 0) {
    return true
  }

  if (remainingBudget < 0) {
    return false
  }

  const memoKey = [
    remainingBudget,
      ...ALLOCATABLE_CHARACTER_STAT_NAMES.map(
        (statName) => remainingSteps[statName],
      ),
  ].join(':')
  const memoizedResult = memo.get(memoKey)

  if (memoizedResult !== undefined) {
    return memoizedResult
  }

  for (const statName of ALLOCATABLE_CHARACTER_STAT_NAMES) {
    const statConfig = statConfigs[statName]

    if (
      remainingSteps[statName] === 0
      || statConfig.pointCost > remainingBudget
    ) {
      continue
    }

    const nextRemainingSteps = {
      ...remainingSteps,
      [statName]: remainingSteps[statName] - 1,
    }

    if (canSpendRemainingBudget(
      remainingBudget - statConfig.pointCost,
      nextRemainingSteps,
      statConfigs,
      memo,
    )) {
      memo.set(memoKey, true)
      return true
    }
  }

  memo.set(memoKey, false)
  return false
}

export function canAllocateCharacterStatBudget(
  budget: number,
  statConfigs: CharacterStatConfigs,
): boolean {
  return canSpendRemainingBudget(
    budget,
    getMaximumStepCounts(statConfigs),
    statConfigs,
    new Map(),
  )
}

function getFeasibleStatNames(
  remainingBudget: number,
  remainingSteps: AllocatedStepCounts,
  statConfigs: CharacterStatConfigs,
  memo: Map<string, boolean>,
): readonly AllocatableCharacterStatName[] {
  return ALLOCATABLE_CHARACTER_STAT_NAMES.filter((statName) => {
    const statConfig = statConfigs[statName]

    if (
      remainingSteps[statName] === 0
      || statConfig.pointCost > remainingBudget
    ) {
      return false
    }

    return canSpendRemainingBudget(
      remainingBudget - statConfig.pointCost,
      {
        ...remainingSteps,
        [statName]: remainingSteps[statName] - 1,
      },
      statConfigs,
      memo,
    )
  })
}

function addStatSteps(
  statConfig: CharacterStatConfigs[AllocatableCharacterStatName],
  allocatedSteps: number,
): number {
  return Number(
    (statConfig.base + allocatedSteps * statConfig.step).toFixed(10),
  )
}

export function allocateCharacterStats({
  budget,
  fixedMovementSpeed,
  randomSource,
  statConfigs,
}: AllocateCharacterStatsOptions): CharacterStats {
  if (!Number.isSafeInteger(budget) || budget < 0) {
    throw new Error(
      `Cannot allocate character stats: budget ${budget} must be a non-negative safe integer`,
    )
  }

  if (!canAllocateCharacterStatBudget(budget, statConfigs)) {
    throw new Error(
      `Cannot allocate character stats: budget ${budget} has no complete allocation`,
    )
  }

  const allocatedSteps = createEmptyStepCounts()
  const maximumSteps = getMaximumStepCounts(statConfigs)
  const remainingSteps = { ...maximumSteps }
  const feasibilityMemo = new Map<string, boolean>()
  let remainingBudget = budget

  while (remainingBudget > 0) {
    const feasibleStatNames = getFeasibleStatNames(
      remainingBudget,
      remainingSteps,
      statConfigs,
      feasibilityMemo,
    )

    if (feasibleStatNames.length === 0) {
      throw new Error(
        `Cannot allocate character stats: budget ${budget} became unreachable with ${remainingBudget} points remaining`,
      )
    }

    const selectedStatName = selectWeightedCharacterItem(
      feasibleStatNames,
      (statName) => statConfigs[statName].allocationWeight,
      randomSource,
      'stat allocation',
    )
    const selectedConfig = statConfigs[selectedStatName]

    allocatedSteps[selectedStatName] += 1
    remainingSteps[selectedStatName] -= 1
    remainingBudget -= selectedConfig.pointCost
  }

  return {
    health: addStatSteps(statConfigs.health, allocatedSteps.health),
    attack: addStatSteps(statConfigs.attack, allocatedSteps.attack),
    defense: addStatSteps(statConfigs.defense, allocatedSteps.defense),
    attacksPerSecond: addStatSteps(
      statConfigs.attacksPerSecond,
      allocatedSteps.attacksPerSecond,
    ),
    movementSpeed: fixedMovementSpeed,
  }
}

export function calculateCharacterStatInvestment(
  stats: CharacterStats,
  statConfigs: CharacterStatConfigs,
): CharacterStatInvestment {
  const byStat = Object.fromEntries(
    ALLOCATABLE_CHARACTER_STAT_NAMES.map((statName) => {
      const statConfig = statConfigs[statName]
      const unroundedSteps =
        (stats[statName] - statConfig.base) / statConfig.step
      const allocatedSteps = Math.round(unroundedSteps)

      if (
        stats[statName] < statConfig.base
        || stats[statName] > statConfig.max
        || Math.abs(unroundedSteps - allocatedSteps)
          >= Number.EPSILON * 10
      ) {
        throw new Error(
          `Cannot calculate character stat investment: ${statName} value ${stats[statName]} is outside its configured steps`,
        )
      }

      return [statName, allocatedSteps * statConfig.pointCost]
    }),
  ) as Record<AllocatableCharacterStatName, number>

  return {
    byStat,
    total: ALLOCATABLE_CHARACTER_STAT_NAMES.reduce(
      (total, statName) => total + byStat[statName],
      0,
    ),
  }
}
