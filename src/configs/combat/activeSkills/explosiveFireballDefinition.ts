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
      damageMultiplierPerTick: 0.16,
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

function createSlow(
  ratio: number,
  durationSeconds: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'fireball_slow',
    trigger: 'after_skill_damage',
    target: { type: 'hit_targets' },
    type: 'apply_status',
    status: {
      statusId: 'fireball_slow',
      tags: ['debuff'],
      durationSeconds,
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
        ratio,
      },
    },
  }
}

function createStun(
  durationSeconds: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'fireball_stun',
    trigger: 'after_skill_damage',
    target: { type: 'hit_targets' },
    type: 'apply_status',
    status: {
      statusId: 'stun',
      tags: ['control', 'debuff'],
      durationSeconds,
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
  }
}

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
      replaceEffects: [createExplosion(16, 2.2)],
    },
    level3: {
      cooldownSeconds: 4.5,
      targeting: createTargeting(24),
      replaceEffects: [createExplosion(24, 3.2)],
    },
    level4: {
      cooldownSeconds: 3.8,
      replaceEffects: [createExplosion(24, 4.5)],
      addEffects: [BURN],
    },
  },
  branches: {
    A: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.explosive_fireball.A
          .presentation,
      level5: {
        cooldownSeconds: 3,
        replaceEffects: [createExplosion(24, 6, 10, 1.5)],
      },
      level6: {
        cooldownSeconds: 1.8,
        replaceEffects: [createExplosion(26, 8, 14, 1.8)],
      },
      level7: {
        cooldownSeconds: 1.3,
        replaceEffects: [createExplosion(28, 11, 16, 2)],
      },
      level8: {
        cooldownSeconds: 0.8,
        replaceEffects: [createExplosion(30, 15, 18, 2.2)],
        addEffects: [{
          effectId: 'fireball_core_bonus',
          trigger: 'after_skill_damage',
          target: {
            type: 'closest_hit_target_to_impact',
          },
          type: 'damage',
          damageMultiplier: 5,
        }],
      },
    },
    B: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.explosive_fireball.B
          .presentation,
      level5: {
        replaceEffects: [createExplosion(24, 5.5)],
        addEffects: [createArea(22, 5, 0.3)],
      },
      level6: {
        cooldownSeconds: 3.2,
        replaceEffects: [
          createExplosion(26, 7),
          createArea(24, 6, 0.45),
        ],
      },
      level7: {
        cooldownSeconds: 2.4,
        replaceEffects: [
          createExplosion(28, 9.5),
          createArea(26, 7, 0.65),
        ],
      },
      level8: {
        cooldownSeconds: 1.6,
        replaceEffects: [
          createExplosion(32, 14),
          createArea(32, 8, 0.9),
        ],
      },
    },
    C: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.explosive_fireball.C
          .presentation,
      level5: {
        replaceEffects: [createExplosion(24, 5.5)],
        addEffects: [
          createKnockback(10),
          createSlow(-0.25, 3),
        ],
      },
      level6: {
        cooldownSeconds: 2.5,
        replaceEffects: [
          createExplosion(26, 8),
          createKnockback(15),
        ],
      },
      level7: {
        cooldownSeconds: 1.8,
        replaceEffects: [
          createExplosion(28, 11),
          createSlow(-0.45, 5),
        ],
      },
      level8: {
        cooldownSeconds: 1.2,
        replaceEffects: [
          createExplosion(32, 15),
          createKnockback(22),
          createSlow(-0.6, 6),
        ],
        addEffects: [createStun(1.5)],
      },
    },
  },
} as const satisfies ActiveSkillDefinition
