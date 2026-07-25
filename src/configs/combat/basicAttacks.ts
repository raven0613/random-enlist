import {
  TARGET_LOCK_STRATEGIES,
  TARGET_PRIORITIES,
} from './targeting.ts'

export const BASIC_ATTACKS = [
  {
    id: 'slash',
    displayName: '斬擊',
    delivery: 'melee',
    target: 'single',
    targetPriority: TARGET_PRIORITIES.nearestEnemy,
    targetLockStrategy: TARGET_LOCK_STRATEGIES.perAction,
    damageMultiplier: 1,
    rangeRatio: 0.025,
  },
  {
    id: 'piercing_shot',
    displayName: '穿刺射擊',
    delivery: 'ranged',
    target: 'single',
    targetPriority: TARGET_PRIORITIES.nearestEnemy,
    targetLockStrategy: TARGET_LOCK_STRATEGIES.perAction,
    damageMultiplier: 0.9,
    rangeRatio: 0.40,
    projectile: {
      speed: 52,
      collisionWidth: 1.2,
      maximumDistance: 100,
      maximumLifetimeSeconds: 2.5,
      interception: 'first_valid_unit',
    },
  },
  {
    id: 'magic_bolt',
    displayName: '魔力彈',
    delivery: 'ranged',
    target: 'single',
    targetPriority: TARGET_PRIORITIES.nearestEnemy,
    targetLockStrategy: TARGET_LOCK_STRATEGIES.perAction,
    damageMultiplier: 0.95,
    rangeRatio: 0.25,
    projectile: {
      speed: 44,
      collisionWidth: 1.4,
      maximumDistance: 100,
      maximumLifetimeSeconds: 3,
      interception: 'first_valid_unit',
    },
  },
  {
    id: 'heavy_hammer',
    displayName: '重槌',
    delivery: 'melee',
    target: 'single',
    targetPriority: TARGET_PRIORITIES.nearestEnemy,
    targetLockStrategy: TARGET_LOCK_STRATEGIES.perAction,
    damageMultiplier: 1.2,
    rangeRatio: 0.02,
  },
] as const

export type BasicAttackConfig = (typeof BASIC_ATTACKS)[number]
export type BasicAttackId = BasicAttackConfig['id']
