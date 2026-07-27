import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import type {
  BattleEvent,
  CombatantState,
} from '../battle/combatTypes.ts'
import {
  executeSkillEffects,
} from '../skills/executeSkillEffects.ts'
import type {
  StatusLifecycleTrigger,
} from './statusTypes.ts'

interface ExecuteStatusLifecycleTriggersInput {
  readonly battleConfig: BattleConfig
  readonly battleId: string
  readonly combatants: readonly CombatantState[]
  readonly effectExecutionBudget: number
  readonly nextEffectSequence: number
  readonly triggers: readonly StatusLifecycleTrigger[]
}

interface ExecuteStatusLifecycleTriggersResult {
  readonly combatants: readonly CombatantState[]
  readonly events: readonly BattleEvent[]
  readonly nextEffectSequence: number
  readonly remainingEffectExecutions: number
}

export function executeStatusLifecycleTriggers({
  battleConfig,
  battleId,
  combatants,
  effectExecutionBudget,
  nextEffectSequence,
  triggers,
}: ExecuteStatusLifecycleTriggersInput): ExecuteStatusLifecycleTriggersResult {
  let nextCombatants = combatants
  let sequence = nextEffectSequence
  let remainingEffectExecutions = effectExecutionBudget
  const events: BattleEvent[] = []

  for (const lifecycleTrigger of triggers) {
    const { status } = lifecycleTrigger
    const skillContext = status.snapshot.skillContext

    if (!skillContext) {
      continue
    }

    const result = executeSkillEffects({
      actionId: skillContext.actionId,
      battleConfig,
      battleId,
      castId: skillContext.castId,
      combatants: nextCombatants,
      deliveryDirection: null,
      effectExecutionBudget: remainingEffectExecutions,
      hitTargetIds: [status.targetId],
      nextEffectSequence: sequence,
      resolvedSkill: skillContext.resolvedSkill,
      selectedTargetId: skillContext.selectedTargetId,
      simulationTimeSeconds:
        skillContext.simulationTimeSeconds,
      sourceAttackAttribute:
        status.snapshot.sourceAttackAttribute,
      sourceAttackPower: status.snapshot.sourceAttackPower,
      sourceDefensePower: status.snapshot.sourceDefensePower,
      sourceHealingPower: status.snapshot.sourceHealingPower,
      sourceId: status.sourceId,
      trigger: lifecycleTrigger.trigger,
      triggerStatuses: lifecycleTrigger.relatedStatuses,
      triggerStatusId: status.statusId,
    })

    nextCombatants = result.combatants
    sequence = result.nextEffectSequence
    remainingEffectExecutions -= result.effectExecutions
    events.push(...result.events)
  }

  return {
    combatants: nextCombatants,
    events,
    nextEffectSequence: sequence,
    remainingEffectExecutions,
  }
}
