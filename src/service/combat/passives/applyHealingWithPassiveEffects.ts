import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import {
  applyHealing,
} from '../battle/applyCombatHealing.ts'
import type {
  BattleEvent,
  CombatEffectSource,
  CombatantState,
} from '../battle/combatTypes.ts'
import {
  executePassiveEffects,
} from './executePassiveEffects.ts'

interface ApplyHealingWithPassiveEffectsInput {
  readonly actionId: string
  readonly battleConfig: BattleConfig
  readonly battleId: string
  readonly combatants: readonly CombatantState[]
  readonly effectExecutionBudget: number
  readonly effectSource: CombatEffectSource
  readonly nextEffectSequence: number
  readonly requestedAmount: number
  readonly simulationTimeSeconds: number
  readonly sourceId: string
  readonly targetId: string
}

export function applyHealingWithPassiveEffects(
  input: ApplyHealingWithPassiveEffectsInput,
): {
  readonly combatants: readonly CombatantState[]
  readonly events: readonly BattleEvent[]
  readonly nextEffectSequence: number
  readonly effectExecutions: number
  readonly healedAmount: number
} {
  const healing = applyHealing(input)

  if (!healing.event) {
    return {
      combatants: healing.combatants,
      events: [],
      nextEffectSequence: input.nextEffectSequence,
      effectExecutions: 0,
      healedAmount: healing.healedAmount,
    }
  }

  const passive = executePassiveEffects({
    battleConfig: input.battleConfig,
    battleId: input.battleId,
    combatants: healing.combatants,
    effectExecutionBudget: input.effectExecutionBudget,
    event: {
      type: 'healing_completed',
      actionId: input.actionId,
      sourceId: input.sourceId,
      targetId: input.targetId,
      targetHealthBeforeHealing:
        healing.event.targetHealthBeforeHealing ?? 0,
      targetHealthAfterHealing:
        healing.event.targetHealthAfterHealing ?? 0,
      actualHealing: healing.healedAmount,
      simulationTimeSeconds: input.simulationTimeSeconds,
    },
    nextEffectSequence: input.nextEffectSequence,
  })

  return {
    combatants: passive.combatants,
    events: [healing.event, ...passive.events],
    nextEffectSequence: passive.nextEffectSequence,
    effectExecutions: passive.effectExecutions,
    healedAmount: healing.healedAmount,
  }
}
