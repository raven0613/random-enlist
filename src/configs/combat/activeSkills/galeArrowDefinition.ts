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

const HIT_TARGETS = { type: 'hit_targets' } as const
const SOURCE = { type: 'source' } as const

function createDamage(
  fullTailwindDamage: number,
  projectileStage = 'main',
  triggersOnHitAbilities = false,
  mainDamage = 1.2,
): ActiveSkillEffectDefinition {
  return {
    effectId: projectileStage === 'main'
      ? 'gale_main_damage'
      : `gale_${projectileStage}_damage`,
    trigger: 'projectile_hit',
    projectileStage,
    target: HIT_TARGETS,
    type: 'damage',
    damageMultiplier: projectileStage === 'main'
      ? mainDamage
      : fullTailwindDamage,
    ...(projectileStage === 'main'
      ? {
          scalings: [{
            type: 'source_snapshot_status_threshold',
            statusId: 'tailwind',
            minimumStacks: 3,
            multiplier: fullTailwindDamage / mainDamage,
          }] as const,
        }
      : {}),
    triggersOnHitAbilities,
  }
}

function createTailwind(
  naturalExpiration?: 'never',
  durationSeconds = 8,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'gale_tailwind',
    trigger: 'projectile_hit',
    target: SOURCE,
    type: 'apply_status',
    status: {
      statusId: 'tailwind',
      tags: ['buff'],
      durationSeconds,
      maximumStacks: 3,
      stackingGroup: 'tailwind',
      stackingScope: 'per_source',
      stackingPolicy: 'stack_by_source',
      sourceDeathPolicy: 'persist',
      naturalExpiration,
      removedByControl: ['stun', 'sleep'],
      payload: { type: 'marker' },
    },
  }
}

function createFollowUp(
  effectId: string,
  currentStage: string,
  spawnedStage: string,
): ActiveSkillEffectDefinition {
  return {
    effectId,
    trigger: 'projectile_hit',
    projectileStage: currentStage,
    condition: currentStage === 'main'
      ? {
          type: 'source_snapshot_status_stacks_at_least',
          statusId: 'tailwind',
          stacks: 3,
        }
      : undefined,
    target: HIT_TARGETS,
    type: 'launch_projectile',
    spawnedProjectileStage: spawnedStage,
    targetPolicy: 'effect_target_or_nearest_enemy',
  }
}

function createSlow(
  ratio: number,
  requiredStacks = 3,
  durationSeconds = 3,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'gale_slow',
    trigger: 'projectile_hit',
    condition: {
      type: 'source_snapshot_status_stacks_at_least',
      statusId: 'tailwind',
      stacks: requiredStacks,
    },
    target: HIT_TARGETS,
    type: 'apply_status',
    status: {
      statusId: 'gale_slow',
      tags: ['debuff'],
      durationSeconds,
      maximumStacks: 1,
      stackingGroup: 'gale_slow',
      stackingScope: 'per_source_target',
      stackingPolicy: 'highest',
      sourceDeathPolicy: 'persist',
      payload: {
        type: 'attribute_modifier',
        attribute: 'movement_speed',
        layer: 'gale_slow',
        operation: 'highest',
        ratio,
      },
    },
  }
}

const REMOVE_TAILWIND = {
  effectId: 'gale_consume_tailwind',
  trigger: 'cast_complete',
  condition: {
    type: 'source_status_stacks_at_least',
    statusId: 'tailwind',
    stacks: 3,
  },
  target: SOURCE,
  type: 'remove_status',
  statusId: 'tailwind',
} as const satisfies ActiveSkillEffectDefinition

const TARGETING = {
  castRangeRatio: 0.65,
  priority: TARGET_PRIORITIES.nearestEnemy,
  lockStrategy: TARGET_LOCK_STRATEGIES.perAction,
} as const

export const GALE_ARROW_DEFINITION = {
  id: 'gale_arrow',
  displayName: '疾風箭',
  iconId: 'gale_arrow',
  base: {
    cooldownSeconds: 3,
    castSeconds: 0.7,
    targeting: TARGETING,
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
    effects: [createDamage(1.2)],
  },
  fixedUpgrades: {
    level2: {
      castSeconds: 0.5,
      replaceEffects: [createDamage(1.5, 'main', false, 1.5)],
    },
    level3: {
      cooldownSeconds: 2.4,
      cooldownStatusModifier: {
        statusId: 'tailwind',
        secondsPerStack: -0.35,
      },
      replaceEffects: [createDamage(1.9, 'main', false, 1.9)],
      addEffects: [createTailwind()],
    },
    level4: {
      cooldownSeconds: 2.2,
      replaceEffects: [createDamage(2.8, 'main', false, 2.2)],
    },
  },
  branches: {
    A: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.gale_arrow.A
          .presentation,
      level5: {
        replaceEffects: [
          createDamage(3.2, 'main', false, 2.5),
        ],
        addEffects: [
          createFollowUp(
            'gale_spawn_followup_one',
            'main',
            'followup_one',
          ),
          createDamage(0.9, 'followup_one'),
        ],
      },
      level6: {
        cooldownSeconds: 1.6,
        replaceEffects: [
          createDamage(3.6, 'main', false, 2.8),
          createDamage(1.4, 'followup_one'),
        ],
      },
      level7: {
        cooldownSeconds: 1.3,
        replaceEffects: [
          createDamage(4, 'main', false, 3.1),
          createDamage(1.8, 'followup_one', true),
        ],
      },
      level8: {
        cooldownSeconds: 1,
        replaceEffects: [
          createDamage(4.5, 'main', false, 3.5),
        ],
        addEffects: [
          createFollowUp(
            'gale_spawn_followup_two',
            'followup_one',
            'followup_two',
          ),
          createDamage(1.3, 'followup_two', true),
        ],
      },
    },
    B: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.gale_arrow.B
          .presentation,
      level5: {
        replaceEffects: [
          createDamage(3.5, 'main', false, 2.5),
        ],
      },
      level6: {
        cooldownSeconds: 1.7,
        replaceEffects: [
          createDamage(4, 'main', false, 2.8),
          createTailwind('never'),
        ],
      },
      level7: {
        cooldownSeconds: 1.3,
        replaceEffects: [
          createDamage(4.6, 'main', false, 3.2),
        ],
        conditionalCast: {
          castSeconds: 0.2,
          condition: {
            type: 'source_status_stacks_at_least',
            statusId: 'tailwind',
            stacks: 2,
          },
        },
      },
      level8: {
        cooldownSeconds: 0.4,
        replaceEffects: [
          createDamage(10, 'main', false, 6),
        ],
      },
    },
    C: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.gale_arrow.C
          .presentation,
      level5: {
        cooldownSeconds: 1.7,
        replaceEffects: [
          createDamage(3.8, 'main', false, 2.7),
        ],
        addEffects: [
          createSlow(-0.35),
          REMOVE_TAILWIND,
        ],
      },
      level6: {
        cooldownSeconds: 1.3,
        replaceEffects: [
          createDamage(5, 'main', false, 3.2),
        ],
      },
      level7: {
        cooldownSeconds: 1,
        replaceEffects: [
          createDamage(5.8, 'main', false, 3.7),
          createSlow(-0.55, 2, 5),
        ],
      },
      level8: {
        cooldownSeconds: 0.8,
        replaceEffects: [
          createDamage(7.5, 'main', false, 4.5),
        ],
        addEffects: [
          {
            effectId: 'gale_knockback',
            trigger: 'projectile_hit',
            condition: {
              type: 'source_snapshot_status_stacks_at_least',
              statusId: 'tailwind',
              stacks: 3,
            },
            target: HIT_TARGETS,
            type: 'forced_displacement',
            direction: 'away_from_source',
            distance: 18,
          },
          {
            ...createTailwind(),
            effectId: 'gale_retained_tailwind',
            trigger: 'cast_complete',
            condition: {
              type: 'source_snapshot_status_stacks_at_least',
              statusId: 'tailwind',
              stacks: 3,
            },
          },
        ],
      },
    },
  },
} as const satisfies ActiveSkillDefinition
