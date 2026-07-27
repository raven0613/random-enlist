import {
  TARGET_LOCK_STRATEGIES,
  TARGET_PRIORITIES,
} from '../targeting.ts'
import type {
  ActiveSkillDefinition,
  ActiveSkillEffectDefinition,
} from './activeSkillTypes.ts'
import {
  ACTIVE_SKILL_BRANCH_DEFINITIONS,
} from './activeSkillBranchDefinitions.ts'

function createExplosion(
  radius: number,
  damageMultiplier = 1.65,
  centerRadius?: number,
  centerMultiplier?: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'fireball_explosion',
    trigger: 'projectile_hit',
    target: {
      type: 'nearby_enemies',
      center: 'impact',
      radius,
      distanceMeasurement: 'centers',
    },
    type: 'damage',
    damageMultiplier,
    ...(centerRadius !== undefined && centerMultiplier !== undefined
      ? {
          scalings: [{
            type: 'distance_to_impact',
            radius: centerRadius,
            multiplier: centerMultiplier,
          }] as const,
        }
      : {}),
  }
}

const BURN = {
  effectId: 'fireball_burn',
  trigger: 'after_skill_damage',
  target: { type: 'hit_targets' },
  type: 'apply_status',
  status: {
    statusId: 'fireball_burn',
    tags: ['debuff', 'damage_over_time'],
    durationSeconds: 4,
    maximumStacks: 1,
    stackingGroup: 'fireball_burn',
    stackingScope: 'per_source_target',
    stackingPolicy: 'refresh_by_source',
    sourceDeathPolicy: 'persist',
    payload: {
      type: 'periodic_damage',
      intervalSeconds: 1,
      damageMultiplierPerTick: 0.08,
    },
  },
} as const satisfies ActiveSkillEffectDefinition

function createArea(
  radius: number,
  durationSeconds: number,
  damageMultiplierPerTick: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'fireball_area',
    trigger: 'projectile_hit',
    target: { type: 'hit_targets' },
    type: 'create_damage_area',
    radius,
    durationSeconds,
    intervalSeconds: 1,
    damageMultiplierPerTick,
  }
}

function createKnockback(
  distance: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'fireball_knockback',
    trigger: 'after_skill_damage',
    target: { type: 'hit_targets' },
    type: 'forced_displacement',
    direction: 'away_from_source',
    origin: 'impact',
    distance,
  }
}

const SLOW = {
  effectId: 'fireball_slow',
  trigger: 'after_skill_damage',
  target: { type: 'hit_targets' },
  type: 'apply_status',
  status: {
    statusId: 'fireball_slow',
    tags: ['debuff'],
    durationSeconds: 3,
    maximumStacks: 1,
    stackingGroup: 'fireball_slow',
    stackingScope: 'per_source_target',
    stackingPolicy: 'highest',
    sourceDeathPolicy: 'persist',
    payload: {
      type: 'attribute_modifier',
      attribute: 'movement_speed',
      layer: 'fireball_slow',
      operation: 'highest',
      ratio: -0.3,
    },
  },
} as const satisfies ActiveSkillEffectDefinition

const STUN = {
  effectId: 'fireball_stun',
  trigger: 'after_skill_damage',
  target: { type: 'hit_targets' },
  type: 'apply_status',
  status: {
    statusId: 'stun',
    tags: ['control', 'debuff'],
    durationSeconds: 0.8,
    maximumStacks: 1,
    stackingGroup: 'stun',
    stackingScope: 'per_source_target',
    stackingPolicy: 'independent',
    sourceDeathPolicy: 'persist',
    payload: {
      type: 'control',
      controlType: 'stun',
    },
  },
} as const satisfies ActiveSkillEffectDefinition

function createTargeting(radius: number) {
  return {
    castRangeRatio: 0.8,
    priority: TARGET_PRIORITIES.mostEnemiesInArea,
    lockStrategy: TARGET_LOCK_STRATEGIES.perAction,
    areaTargetRadius: radius,
  } as const
}

export const EXPLOSIVE_FIREBALL_DEFINITION = {
  id: 'explosive_fireball',
  displayName: '爆裂火球',
  iconId: 'explosive_fireball',
  base: {
    cooldownSeconds: 6,
    castSeconds: 1.4,
    targeting: createTargeting(16),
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
      interception: 'first_valid_unit',
    },
    effects: [createExplosion(16, 1.4)],
  },
  fixedUpgrades: {
    level2: {
      replaceEffects: [createExplosion(16)],
    },
    level3: {
      targeting: createTargeting(20),
      replaceEffects: [createExplosion(20)],
    },
    level4: {
      addEffects: [BURN],
    },
  },
  branches: {
    A: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.explosive_fireball.A
          .presentation,
      level5: {
        replaceEffects: [createExplosion(20, 1.65, 8, 1.3)],
      },
      level6: {
        replaceEffects: [createExplosion(20, 1.65, 10, 1.3)],
      },
      level7: {
        replaceEffects: [createExplosion(20, 1.65, 10, 1.5)],
      },
      level8: {
        addEffects: [{
          effectId: 'fireball_core_bonus',
          trigger: 'after_skill_damage',
          target: {
            type: 'closest_hit_target_to_impact',
          },
          type: 'damage',
          damageMultiplier: 0.9,
        }],
      },
    },
    B: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.explosive_fireball.B
          .presentation,
      level5: {
        addEffects: [createArea(18, 5, 0.18)],
      },
      level6: {
        replaceEffects: [createArea(18, 6, 0.18)],
      },
      level7: {
        replaceEffects: [createArea(18, 6, 0.22)],
      },
      level8: {
        replaceEffects: [createArea(24, 7, 0.22)],
      },
    },
    C: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.explosive_fireball.C
          .presentation,
      level5: {
        addEffects: [createKnockback(9)],
      },
      level6: {
        replaceEffects: [createKnockback(14)],
      },
      level7: {
        addEffects: [SLOW],
      },
      level8: {
        replaceEffects: [createKnockback(19)],
        addEffects: [STUN],
      },
    },
  },
} as const satisfies ActiveSkillDefinition
