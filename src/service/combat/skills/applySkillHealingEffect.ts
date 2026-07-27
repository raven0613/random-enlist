import type {
  ActiveSkillEffectDefinition,
} from '../../../configs/combat/activeSkills.ts'
import {
  applyHealing,
} from '../battle/applyCombatHealing.ts'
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
  readonly combatants: readonly CombatantState[]
  readonly damageResults: readonly CombatDamageResult[]
  readonly effect: HealingEffect
  readonly sourceAttackPower: number
  readonly sourceHealingPower?: number
  readonly sourceId: string
  readonly target: CombatantState
}

export function applySkillHealingEffect(
  input: ApplySkillHealingEffectInput,
): {
  readonly combatants: readonly CombatantState[]
  readonly events: readonly BattleEvent[]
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

  const result = applyHealing(
    input.combatants,
    input.sourceId,
    target.instanceId,
    requestedAmount,
  )

  return {
    combatants: result.combatants,
    events: result.event ? [result.event] : [],
  }
}
