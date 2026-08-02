import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import type {
  BattleEvent,
  CombatantState,
} from '../battle/combatTypes.ts'
import type {
  CombatantMovement,
} from '../battle/combatMovement.ts'
import {
  getCombatantMovementDistance,
} from '../battle/combatMovement.ts'
import {
  executePassiveEffects,
} from './executePassiveEffects.ts'

interface ExecuteMovementPassivesInput {
  readonly battleConfig: BattleConfig
  readonly battleId: string
  readonly combatants: readonly CombatantState[]
  readonly movements: readonly CombatantMovement[]
  readonly effectExecutionBudget: number
  readonly nextEffectSequence: number
  readonly simulationTimeSeconds: number
}

export function executeMovementPassives(
  input: ExecuteMovementPassivesInput,
): {
  readonly combatants: readonly CombatantState[]
  readonly events: readonly BattleEvent[]
  readonly nextEffectSequence: number
  readonly effectExecutions: number
} {
  let combatants = input.combatants
  let nextEffectSequence = input.nextEffectSequence
  let effectExecutions = 0
  const events: BattleEvent[] = []

  for (const [movementIndex, movement] of input.movements.entries()) {
    const combatant = combatants.find(
      ({ instanceId }) => instanceId === movement.combatantId,
    )

    if (!combatant) {
      continue
    }

    const result = executePassiveEffects({
      battleConfig: input.battleConfig,
      battleId: input.battleId,
      combatants,
      effectExecutionBudget:
        input.effectExecutionBudget - effectExecutions,
      event: {
        type: 'combatant_moved',
        actionId:
          `movement:${input.battleId}:`
          + `${input.simulationTimeSeconds}:`
          + `${movementIndex}:${combatant.instanceId}`,
        sourceId: combatant.instanceId,
        targetId: combatant.instanceId,
        distance: getCombatantMovementDistance(movement),
      },
      nextEffectSequence,
    })

    combatants = result.combatants
    nextEffectSequence = result.nextEffectSequence
    effectExecutions += result.effectExecutions
    events.push(...result.events)
  }

  return {
    combatants,
    events,
    nextEffectSequence,
    effectExecutions,
  }
}
