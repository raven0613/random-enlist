import {
  PASSIVE_ABILITIES,
} from '../../../configs/combat/passiveAbilities.ts'
import type {
  CombatantState,
} from './combatTypes.ts'

function getPassiveEffects(combatant: CombatantState) {
  const passiveIds = new Set(combatant.passiveAbilityIds)

  return PASSIVE_ABILITIES.filter(({ id }) => passiveIds.has(id))
    .map(({ effect }) => effect)
}

export function getActiveSkillCooldownMultiplier(
  combatant: CombatantState,
): number {
  return getPassiveEffects(combatant).reduce(
    (multiplier, effect) =>
      effect.type === 'active_skill_cooldown_multiplier'
        ? multiplier * effect.multiplier
        : multiplier,
    1,
  )
}

export function getActiveSkillDamageMultiplier(
  combatant: CombatantState,
): number {
  return getPassiveEffects(combatant).reduce(
    (multiplier, effect) =>
      effect.type === 'active_skill_damage_multiplier'
        ? multiplier * effect.multiplier
        : multiplier,
    1,
  )
}
