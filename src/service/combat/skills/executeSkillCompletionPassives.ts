import type {
  BattleEvent,
  CombatDamageResult,
  CombatantState,
} from '../battle/combatTypes.ts'
import type {
  PassiveEffectExecutionResult,
} from '../passives/passiveExecutionTypes.ts'
import {
  executeSkillDamageGroupPassives,
} from './executeSkillDamageGroupPassives.ts'
import {
  executeSkillTeamworkPassives,
} from './executeSkillTeamworkPassives.ts'
import type {
  ExecuteSkillEffectsInput,
} from './skillEffectTypes.ts'

interface ExecuteSkillCompletionPassivesInput {
  readonly combatants: readonly CombatantState[]
  readonly damageResults: readonly CombatDamageResult[]
  readonly effectExecutionBudget: number
  readonly events: readonly BattleEvent[]
  readonly executeInput: ExecuteSkillEffectsInput
  readonly initialCombatants: readonly CombatantState[]
  readonly nextEffectSequence: number
}

export function executeSkillCompletionPassives(
  input: ExecuteSkillCompletionPassivesInput,
): PassiveEffectExecutionResult {
  const teamwork = executeSkillTeamworkPassives({
    combatants: input.combatants,
    events: input.events,
    executeInput: input.executeInput,
    effectExecutionBudget: input.effectExecutionBudget,
    nextEffectSequence: input.nextEffectSequence,
  })
  const damageGroup = executeSkillDamageGroupPassives({
    combatants: teamwork.combatants,
    damageResults: input.damageResults,
    effectExecutionBudget:
      input.effectExecutionBudget - teamwork.effectExecutions,
    executeInput: input.executeInput,
    initialCombatants: input.initialCombatants,
    nextEffectSequence: teamwork.nextEffectSequence,
  })

  return {
    combatants: damageGroup.combatants,
    events: [...teamwork.events, ...damageGroup.events],
    nextEffectSequence: damageGroup.nextEffectSequence,
    effectExecutions:
      teamwork.effectExecutions + damageGroup.effectExecutions,
  }
}
