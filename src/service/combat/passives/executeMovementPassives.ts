import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import type {
  BattleEvent,
  CombatantState,
} from '../battle/combatTypes.ts'
import {
  executePassiveEffects,
} from './executePassiveEffects.ts'

interface ExecuteAutonomousMovementPassivesInput {
  readonly battleConfig: BattleConfig
  readonly battleId: string
  readonly combatants: readonly CombatantState[]
  readonly distanceByCombatantId:
    ReadonlyMap<string, number>
  readonly effectExecutionBudget: number
  readonly nextEffectSequence: number
  readonly simulationTimeSeconds: number
}

export function executeAutonomousMovementPassives(
  input: ExecuteAutonomousMovementPassivesInput,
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

  for (
    const combatant
    of [...combatants].sort((first, second) =>
      first.instanceId.localeCompare(second.instanceId)
    )
  ) {
    const result = executePassiveEffects({
      battleConfig: input.battleConfig,
      battleId: input.battleId,
      combatants,
      effectExecutionBudget:
        input.effectExecutionBudget - effectExecutions,
      event: {
        type: 'autonomous_movement',
        actionId:
          `movement:${input.battleId}:`
          + `${input.simulationTimeSeconds}:`
          + combatant.instanceId,
        sourceId: combatant.instanceId,
        targetId: combatant.instanceId,
        distance:
          input.distanceByCombatantId.get(
            combatant.instanceId,
          ) ?? 0,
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
