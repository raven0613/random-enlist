import {
  TARGET_LOCK_STRATEGIES,
  TARGET_PRIORITIES,
} from './targeting.ts'

export const ACTIVE_SKILLS = [
  {
    id: 'arc_cannon',
    displayName: '電弧砲',
    iconId: 'arc_cannon',
    cooldownSeconds: 8,
    castSeconds: 0.3,
    castRangeRatio: 0.7,
    targetPriority: TARGET_PRIORITIES.nearestEnemy,
    targetLockStrategy: TARGET_LOCK_STRATEGIES.perAction,
    controlAccumulation: {
      stun: 'continue',
      sleep: 'continue',
    },
    delivery: {
      type: 'projectile',
      speed: 58,
      collisionWidth: 1.8,
      maximumDistance: 100,
      maximumLifetimeSeconds: 2.5,
      interception: 'first_valid_unit',
    },
    effect: {
      type: 'damage',
      damageMultiplier: 1.8,
    },
  },
  {
    id: 'emergency_heal',
    displayName: '緊急治療',
    iconId: 'emergency_heal',
    cooldownSeconds: 10,
    castSeconds: 0.35,
    castRangeRatio: 1,
    targetPriority: TARGET_PRIORITIES.lowestHealthAlly,
    targetLockStrategy: TARGET_LOCK_STRATEGIES.perAction,
    controlAccumulation: {
      stun: 'continue',
      sleep: 'continue',
    },
    delivery: {
      type: 'instant',
    },
    effect: {
      type: 'heal_lowest_health_ally',
      maxHealthRatio: 0.25,
    },
  },
  {
    id: 'shield_bash',
    displayName: '盾牌衝擊',
    iconId: 'shield_bash',
    cooldownSeconds: 9,
    castSeconds: 0.25,
    castRangeRatio: 0.035,
    targetPriority: TARGET_PRIORITIES.nearestEnemy,
    targetLockStrategy: TARGET_LOCK_STRATEGIES.perAction,
    controlAccumulation: {
      stun: 'continue',
      sleep: 'continue',
    },
    delivery: {
      type: 'instant',
    },
    effect: {
      type: 'damage_and_stun',
      damageMultiplier: 1.2,
      stunSeconds: 1,
    },
  },
  {
    id: 'gale_arrow',
    displayName: '疾風箭',
    iconId: 'gale_arrow',
    cooldownSeconds: 7,
    castSeconds: 0.25,
    castRangeRatio: 0.65,
    targetPriority: TARGET_PRIORITIES.nearestEnemy,
    targetLockStrategy: TARGET_LOCK_STRATEGIES.perAction,
    controlAccumulation: {
      stun: 'continue',
      sleep: 'continue',
    },
    delivery: {
      type: 'projectile',
      speed: 64,
      collisionWidth: 1.2,
      maximumDistance: 100,
      maximumLifetimeSeconds: 2,
      interception: 'first_valid_unit',
    },
    effect: {
      type: 'damage_and_knockback',
      damageMultiplier: 1,
      knockbackDistance: 2,
    },
  },
  {
    id: 'explosive_fireball',
    displayName: '爆裂火球',
    iconId: 'explosive_fireball',
    cooldownSeconds: 10,
    castSeconds: 0.5,
    castRangeRatio: 0.75,
    targetPriority: TARGET_PRIORITIES.nearestEnemy,
    targetLockStrategy: TARGET_LOCK_STRATEGIES.perAction,
    controlAccumulation: {
      stun: 'reset_and_pause',
      sleep: 'reset_and_pause',
    },
    delivery: {
      type: 'projectile',
      speed: 38,
      collisionWidth: 2,
      maximumDistance: 100,
      maximumLifetimeSeconds: 3,
      interception: 'ignore_intervening_units',
    },
    effect: {
      type: 'area_damage',
      damageMultiplier: 1.5,
      areaRadius: 2,
    },
  },
  {
    id: 'rallying_call',
    displayName: '集結號令',
    iconId: 'rallying_call',
    cooldownSeconds: 12,
    castSeconds: 0.4,
    castRangeRatio: 1,
    targetPriority: TARGET_PRIORITIES.self,
    targetLockStrategy: TARGET_LOCK_STRATEGIES.perAction,
    controlAccumulation: {
      stun: 'continue',
      sleep: 'continue',
    },
    delivery: {
      type: 'instant',
    },
    effect: {
      type: 'team_attack_buff',
      attackMultiplier: 1.15,
      modifierLayer: 'base_attack',
      durationSeconds: 5,
    },
  },
] as const

export type ActiveSkillConfig = (typeof ACTIVE_SKILLS)[number]
export type ActiveSkillId = ActiveSkillConfig['id']
