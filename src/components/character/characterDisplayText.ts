import type {
  ActiveSkillConfig,
} from '../../configs/combat/activeSkills.ts'
import type {
  BasicAttackConfig,
} from '../../configs/combat/basicAttacks.ts'
import type {
  PassiveAbilityConfig,
} from '../../configs/combat/passiveAbilities.ts'

function formatPercentage(ratio: number): string {
  return `${Math.round(ratio * 100)}%`
}

function formatIncrease(multiplier: number): string {
  return `${Math.round((multiplier - 1) * 100)}%`
}

export function formatBasicAttack(
  basicAttack: BasicAttackConfig,
): string {
  const deliveryLabel = basicAttack.delivery === 'melee' ? '近戰' : '遠程'

  return `${deliveryLabel} · ${formatPercentage(basicAttack.damageMultiplier)} 傷害 · 射程 ${formatPercentage(basicAttack.rangeRatio)} 戰場寬度`
}

export function formatActiveSkill(
  activeSkill: ActiveSkillConfig,
): string {
  const { effect } = activeSkill

  switch (effect.type) {
    case 'damage':
      return `造成 ${formatPercentage(effect.damageMultiplier)} 攻擊傷害`
    case 'heal_lowest_health_ally':
      return `回復最低生命隊友 ${formatPercentage(effect.maxHealthRatio)} 最大生命`
    case 'damage_and_stun':
      return `造成 ${formatPercentage(effect.damageMultiplier)} 傷害，暈眩 ${effect.stunSeconds} 秒`
    case 'damage_and_knockback':
      return `造成 ${formatPercentage(effect.damageMultiplier)} 傷害，擊退 ${effect.knockbackDistance} 單位`
    case 'area_damage':
      return `半徑 ${effect.areaRadius} 內造成 ${formatPercentage(effect.damageMultiplier)} 傷害`
    case 'team_attack_buff':
      return `全隊攻擊提高 ${formatIncrease(effect.attackMultiplier)}，持續 ${effect.durationSeconds} 秒`
  }
}

export function formatPassiveAbility(
  passiveAbility: PassiveAbilityConfig,
): string {
  const { effect } = passiveAbility

  switch (effect.type) {
    case 'active_skill_damage_multiplier':
      return `主動技能傷害提高 ${formatIncrease(effect.multiplier)}`
    case 'max_health_multiplier':
      return `最大生命提高 ${formatIncrease(effect.multiplier)}`
    case 'attack_speed_multiplier':
      return `攻擊速度提高 ${formatIncrease(effect.multiplier)}`
    case 'defense_multiplier':
      return `防禦提高 ${formatIncrease(effect.multiplier)}`
    case 'movement_speed_multiplier':
      return `移動速度提高 ${formatIncrease(effect.multiplier)}`
    case 'active_skill_cooldown_multiplier':
      return `主動技能冷卻縮短 ${formatPercentage(1 - effect.multiplier)}`
  }
}
