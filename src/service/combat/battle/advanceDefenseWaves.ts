import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import {
  createCombatantState,
} from './createBattleState.ts'
import type {
  BattleEvent,
  BattleScenarioState,
  BattleState,
  CombatantState,
} from './combatTypes.ts'

function hasLivingEnemy(
  combatants: readonly CombatantState[],
): boolean {
  return combatants.some(
    ({ isAlive, teamId }) => teamId === 'enemy' && isAlive,
  )
}

export function startDueDefenseWaves(
  state: BattleState,
  battleConfig: BattleConfig,
): {
  readonly combatants: readonly CombatantState[]
  readonly events: readonly BattleEvent[]
  readonly scenario: BattleScenarioState
} {
  if (
    state.phase !== 'fighting'
    || state.scenario.type !== 'defense'
  ) {
    return {
      combatants: state.combatants,
      events: [],
      scenario: state.scenario,
    }
  }

  const totalWaves = state.scenario.waves.length
  let combatants = state.combatants
  let nextWaveIndex = state.scenario.nextWaveIndex
  let enemyClearStartedAtSeconds =
    hasLivingEnemy(combatants)
      ? null
      : state.scenario.enemyClearStartedAtSeconds
        ?? state.simulationTimeSeconds
  const events: BattleEvent[] = []

  while (nextWaveIndex < totalWaves) {
    const wave = state.scenario.waves[nextWaveIndex]

    if (!wave) {
      break
    }

    const earlyArrivalTime =
      enemyClearStartedAtSeconds === null
        ? Number.POSITIVE_INFINITY
        : enemyClearStartedAtSeconds
          + battleConfig.defenseWaveEarlyArrivalDelaySeconds
    const effectiveArrivalTime = Math.min(
      wave.arrivalTimeSeconds,
      earlyArrivalTime,
    )

    if (
      effectiveArrivalTime
      > state.simulationTimeSeconds + Number.EPSILON
    ) {
      break
    }

    combatants = [
      ...combatants,
      ...wave.combatants.map((combatant) =>
        createCombatantState(
          combatant,
          battleConfig,
          state.scenario.type === 'defense'
            ? state.scenario.outpost.positionX
              + state.scenario.outpost.unitWidth / 2
            : battleConfig.battlefieldMinimumX,
        )
      ),
    ]
    events.push({
      type: 'wave_started',
      waveId: wave.id,
      waveNumber: nextWaveIndex + 1,
      totalWaves,
    })
    nextWaveIndex += 1
    enemyClearStartedAtSeconds = null
  }

  return {
    combatants,
    events,
    scenario: {
      ...state.scenario,
      nextWaveIndex,
      enemyClearStartedAtSeconds,
    },
  }
}

export function updateDefenseWaveGap(
  scenario: BattleScenarioState,
  combatants: readonly CombatantState[],
  stepEndTimeSeconds: number,
): BattleScenarioState {
  if (scenario.type !== 'defense') {
    return scenario
  }

  if (hasLivingEnemy(combatants)) {
    return scenario.enemyClearStartedAtSeconds === null
      ? scenario
      : {
          ...scenario,
          enemyClearStartedAtSeconds: null,
        }
  }

  if (
    scenario.nextWaveIndex >= scenario.waves.length
    || scenario.enemyClearStartedAtSeconds !== null
  ) {
    return scenario
  }

  return {
    ...scenario,
    enemyClearStartedAtSeconds: stepEndTimeSeconds,
  }
}

export function hasPendingDefenseWaves(
  scenario: BattleScenarioState,
): boolean {
  return scenario.type === 'defense'
    && scenario.nextWaveIndex < scenario.waves.length
}
