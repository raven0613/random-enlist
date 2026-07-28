import type {
  AllocatableCharacterStatName,
  CharacterStatConfigs,
} from '../../../configs/character/characterStats.ts'
import type {
  CharacterStats,
} from '../characterTypes.ts'
import {
  ALLOCATABLE_CHARACTER_STAT_NAMES,
  calculateCharacterStatInvestment,
} from './characterStatAllocation.ts'

type StepCounts = Record<AllocatableCharacterStatName, number>

interface NormalizeCharacterStatsInput {
  readonly fixedMovementSpeed: number
  readonly sourceStats: CharacterStats
  readonly statConfigs: CharacterStatConfigs
  readonly targetBudget: number
}

function getMaximumStepCounts(
  statConfigs: CharacterStatConfigs,
): StepCounts {
  return Object.fromEntries(
    ALLOCATABLE_CHARACTER_STAT_NAMES.map((statName) => {
      const config = statConfigs[statName]

      return [
        statName,
        Math.round((config.max - config.base) / config.step),
      ]
    }),
  ) as StepCounts
}

function countInvestmentOrderInversions(
  sourceInvestment: Readonly<
    Record<AllocatableCharacterStatName, number>
  >,
  candidateInvestment: Readonly<
    Record<AllocatableCharacterStatName, number>
  >,
): number {
  let inversions = 0

  for (
    let firstIndex = 0;
    firstIndex < ALLOCATABLE_CHARACTER_STAT_NAMES.length;
    firstIndex += 1
  ) {
    const firstName =
      ALLOCATABLE_CHARACTER_STAT_NAMES[firstIndex]

    if (!firstName) {
      continue
    }

    for (
      let secondIndex = firstIndex + 1;
      secondIndex
        < ALLOCATABLE_CHARACTER_STAT_NAMES.length;
      secondIndex += 1
    ) {
      const secondName =
        ALLOCATABLE_CHARACTER_STAT_NAMES[secondIndex]

      if (!secondName) {
        continue
      }

      const sourceDifference =
        sourceInvestment[firstName]
        - sourceInvestment[secondName]
      const candidateDifference =
        candidateInvestment[firstName]
        - candidateInvestment[secondName]

      if (
        sourceDifference !== 0
        && candidateDifference !== 0
        && Math.sign(sourceDifference)
          !== Math.sign(candidateDifference)
      ) {
        inversions += 1
      }
    }
  }

  return inversions
}

function calculateProportionError(
  desiredInvestment: Readonly<
    Record<AllocatableCharacterStatName, number>
  >,
  candidateInvestment: Readonly<
    Record<AllocatableCharacterStatName, number>
  >,
  targetBudget: number,
): number {
  if (targetBudget === 0) {
    return 0
  }

  return ALLOCATABLE_CHARACTER_STAT_NAMES.reduce(
    (error, statName) => {
      const difference =
        desiredInvestment[statName]
        - candidateInvestment[statName]

      return error + difference ** 2
    },
    0,
  )
}

function findBestStepCounts(
  targetBudget: number,
  maximumSteps: StepCounts,
  statConfigs: CharacterStatConfigs,
  sourceInvestment: Readonly<
    Record<AllocatableCharacterStatName, number>
  >,
  desiredInvestment: Readonly<
    Record<AllocatableCharacterStatName, number>
  >,
): StepCounts {
  const currentSteps = {
    health: 0,
    attack: 0,
    defense: 0,
    attacksPerSecond: 0,
  }
  let bestSteps: StepCounts | null = null
  let bestInversions = Number.POSITIVE_INFINITY
  let bestError = Number.POSITIVE_INFINITY

  function visit(statIndex: number, spentBudget: number): void {
    const statName =
      ALLOCATABLE_CHARACTER_STAT_NAMES[statIndex]

    if (!statName) {
      if (spentBudget !== targetBudget) {
        return
      }

      const candidateInvestment = Object.fromEntries(
        ALLOCATABLE_CHARACTER_STAT_NAMES.map((name) => [
          name,
          currentSteps[name] * statConfigs[name].pointCost,
        ]),
      ) as Record<AllocatableCharacterStatName, number>
      const inversions = countInvestmentOrderInversions(
        sourceInvestment,
        candidateInvestment,
      )
      const error = calculateProportionError(
        desiredInvestment,
        candidateInvestment,
        targetBudget,
      )

      if (
        inversions < bestInversions
        || (
          inversions === bestInversions
          && error < bestError
        )
      ) {
        bestInversions = inversions
        bestError = error
        bestSteps = {
          ...currentSteps,
        }
      }
      return
    }

    const pointCost = statConfigs[statName].pointCost
    const affordableSteps = Math.floor(
      (targetBudget - spentBudget) / pointCost,
    )
    const stepLimit = Math.min(
      maximumSteps[statName],
      affordableSteps,
    )

    for (
      let stepCount = 0;
      stepCount <= stepLimit;
      stepCount += 1
    ) {
      currentSteps[statName] = stepCount
      visit(
        statIndex + 1,
        spentBudget + stepCount * pointCost,
      )
    }
  }

  visit(0, 0)

  if (!bestSteps) {
    throw new Error(
      `Cannot normalize character stats: target budget ${targetBudget} is unreachable`,
    )
  }

  return bestSteps
}

function createStats(
  steps: StepCounts,
  fixedMovementSpeed: number,
  statConfigs: CharacterStatConfigs,
): CharacterStats {
  const value = (
    statName: AllocatableCharacterStatName,
  ): number => Number(
    (
      statConfigs[statName].base
      + steps[statName] * statConfigs[statName].step
    ).toFixed(10),
  )

  return {
    health: value('health'),
    attack: value('attack'),
    defense: value('defense'),
    attacksPerSecond: value('attacksPerSecond'),
    movementSpeed: fixedMovementSpeed,
  }
}

export function normalizeCharacterStatsToBudget({
  fixedMovementSpeed,
  sourceStats,
  statConfigs,
  targetBudget,
}: NormalizeCharacterStatsInput): CharacterStats {
  if (!Number.isSafeInteger(targetBudget) || targetBudget < 0) {
    throw new Error(
      `Cannot normalize character stats: target budget ${targetBudget} must be a non-negative safe integer`,
    )
  }

  const sourceInvestment = calculateCharacterStatInvestment(
    sourceStats,
    statConfigs,
  )
  const maximumSteps = getMaximumStepCounts(statConfigs)
  const totalAllocationWeight =
    ALLOCATABLE_CHARACTER_STAT_NAMES.reduce(
      (total, statName) =>
        total + statConfigs[statName].allocationWeight,
      0,
    )
  const desiredInvestment = Object.fromEntries(
    ALLOCATABLE_CHARACTER_STAT_NAMES.map((statName) => {
      const share = sourceInvestment.total > 0
        ? sourceInvestment.byStat[statName]
          / sourceInvestment.total
        : statConfigs[statName].allocationWeight
          / totalAllocationWeight

      return [statName, targetBudget * share]
    }),
  ) as Record<AllocatableCharacterStatName, number>
  const steps = findBestStepCounts(
    targetBudget,
    maximumSteps,
    statConfigs,
    sourceInvestment.byStat,
    desiredInvestment,
  )

  return createStats(
    steps,
    fixedMovementSpeed,
    statConfigs,
  )
}
