import type {
  BattleEvent,
  CombatantState,
} from '../battle/combatTypes.ts'
import {
  executePassiveEffects,
} from '../passives/executePassiveEffects.ts'
import type {
  PassiveEffectExecutionResult,
} from '../passives/passiveExecutionTypes.ts'
import type {
  ExecuteSkillEffectsInput,
} from './skillEffectTypes.ts'

interface ExecuteSkillTeamworkPassivesInput {
  readonly combatants: readonly CombatantState[]
  readonly events: readonly BattleEvent[]
  readonly executeInput: ExecuteSkillEffectsInput
  readonly effectExecutionBudget: number
  readonly nextEffectSequence: number
}

export function executeSkillTeamworkPassives(
  input: ExecuteSkillTeamworkPassivesInput,
): PassiveEffectExecutionResult {
  const movedTargetIds = input.events.flatMap((event) =>
    event.type === 'forced_displacement'
    && Math.abs(event.distance) > Number.EPSILON
      ? [event.targetId]
      : []
  )

  if (movedTargetIds.length === 0) {
    return {
      combatants: input.combatants,
      events: [],
      nextEffectSequence: input.nextEffectSequence,
      effectExecutions: 0,
    }
  }

  return executePassiveEffects({
    battleConfig: input.executeInput.battleConfig,
    battleId: input.executeInput.battleId,
    combatants: input.combatants,
    effectExecutionBudget: input.effectExecutionBudget,
    event: {
      type: 'forced_displacement_completed',
      actionId: input.executeInput.actionId,
      sourceId: input.executeInput.sourceId,
      movedTargetIds: [...new Set(movedTargetIds)],
      simulationTimeSeconds:
        input.executeInput.simulationTimeSeconds,
    },
    nextEffectSequence: input.nextEffectSequence,
  })
}
