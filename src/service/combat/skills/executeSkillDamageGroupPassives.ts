import type {
  CombatDamageResult,
  CombatantState,
} from '../battle/combatTypes.ts'
import {
  executeDamageGroupPassives,
} from '../passives/executePassiveEffects.ts'
import type {
  ExecuteSkillEffectsInput,
} from './skillEffectTypes.ts'

interface ExecuteSkillDamageGroupPassivesInput {
  readonly combatants: readonly CombatantState[]
  readonly damageResults: readonly CombatDamageResult[]
  readonly effectExecutionBudget: number
  readonly executeInput: ExecuteSkillEffectsInput
  readonly initialCombatants: readonly CombatantState[]
  readonly nextEffectSequence: number
}

export function executeSkillDamageGroupPassives(
  input: ExecuteSkillDamageGroupPassivesInput,
) {
  return executeDamageGroupPassives({
    actionId: input.executeInput.actionId,
    battleConfig: input.executeInput.battleConfig,
    battleId: input.executeInput.battleId,
    combatants: input.combatants,
    damageRecords: input.damageResults.map((damageResult) => ({
      damageResult,
      targetHealthBeforeDamage:
        input.initialCombatants.find(
          ({ instanceId }) =>
            instanceId === damageResult.targetId,
        )?.currentHealth ?? 0,
    })),
    effectExecutionBudget: input.effectExecutionBudget,
    groupId: input.executeInput.actionId,
    nextEffectSequence: input.nextEffectSequence,
    sourceId: input.executeInput.sourceId,
  })
}
