import type {
  ActiveSkillEffectDefinition,
} from '../../../configs/combat/activeSkills.ts'
import {
  applyHealingWithPassiveEffects,
} from '../passives/applyHealingWithPassiveEffects.ts'
import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import type {
  BattleEvent,
  CombatDamageResult,
  CombatantState,
} from '../battle/combatTypes.ts'

type HealingEffect = Extract<
  ActiveSkillEffectDefinition,
  {
    readonly type:
      | 'heal'
      | 'heal_from_damage'
      | 'heal_max_health_ratio'
  }
>

interface ApplySkillHealingEffectInput {
  readonly activeSkillId: string
  readonly actionId: string
  readonly battleConfig: BattleConfig
  readonly battleId: string
  readonly combatants: readonly CombatantState[]
  readonly damageResults: readonly CombatDamageResult[]
  readonly effect: HealingEffect
  readonly sourceAttackPower: number
  readonly sourceHealingPower?: number
  readonly sourceId: string
  readonly target: CombatantState
  readonly effectExecutionBudget: number
  readonly nextEffectSequence: number
  readonly simulationTimeSeconds: number
}

export function applySkillHealingEffect(
  input: ApplySkillHealingEffectInput,
): {
  readonly combatants: readonly CombatantState[]
  readonly events: readonly BattleEvent[]
  readonly effectExecutions: number
  readonly nextEffectSequence: number
} {
  const { effect, target } = input
  let requestedAmount: number

  switch (effect.type) {
    case 'heal_max_health_ratio':
      requestedAmount =
        target.stats.health * effect.maxHealthRatio
      break
    case 'heal': {
      const targetHealthRatio =
        target.currentHealth / target.stats.health
      const bonusMultiplier =
        effect.targetHealthBonus
        && targetHealthRatio
          < effect.targetHealthBonus.belowRatio
          ? effect.targetHealthBonus.multiplier
          : 1

      requestedAmount = (
        input.sourceHealingPower
        ?? input.sourceAttackPower
      ) * effect.amountMultiplier * bonusMultiplier
      break
    }
    case 'heal_from_damage':
      requestedAmount = Math.min(
        input.damageResults.reduce(
          (total, result) =>
            total + result.actualHealthDamage,
          0,
        ) * effect.actualHealthDamageRatio,
        input.sourceAttackPower
          * effect.maximumSourceAttackMultiplier,
      )
      break
  }

  const result = applyHealingWithPassiveEffects({
    actionId: input.actionId,
    battleConfig: input.battleConfig,
    battleId: input.battleId,
    combatants: input.combatants,
    effectExecutionBudget: input.effectExecutionBudget,
    effectSource: {
      type: 'active_skill',
      activeSkillId: input.activeSkillId,
    },
    nextEffectSequence: input.nextEffectSequence,
    requestedAmount,
    simulationTimeSeconds: input.simulationTimeSeconds,
    sourceId: input.sourceId,
    targetId: target.instanceId,
  })

  return {
    combatants: result.combatants,
    events: result.events,
    effectExecutions: result.effectExecutions,
    nextEffectSequence: result.nextEffectSequence,
  }
}
