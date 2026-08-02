import type {
  ActiveSkillEffectDefinition,
} from '../../../configs/combat/activeSkills.ts'
import type {
  CombatantState,
} from '../battle/combatTypes.ts'

export function refundActiveSkillCooldown(
  combatants: readonly CombatantState[],
  targetId: string,
  effect: Extract<
    ActiveSkillEffectDefinition,
    { readonly type: 'refund_active_skill_cooldown' }
  >,
  cooldownSeconds: number,
): readonly CombatantState[] {
  const refundRatio = effect.refund.type === 'seconds'
    ? effect.refund.seconds / cooldownSeconds
    : effect.refund.ratio

  return combatants.map((combatant) =>
    combatant.instanceId === targetId
      ? {
          ...combatant,
          activeSkillProgress: Math.min(
            1,
            combatant.activeSkillProgress + refundRatio,
          ),
        }
      : combatant
  )
}
