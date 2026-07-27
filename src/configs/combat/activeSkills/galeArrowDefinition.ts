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
): ActiveSkillEffectDefinition {
  return {
    effectId: projectileStage === 'main'
      ? 'gale_main_damage'
      : `gale_${projectileStage}_damage`,
    trigger: 'projectile_hit',
    projectileStage,
    target: HIT_TARGETS,
    type: 'damage',
    damageMultiplier: projectileStage === 'main' ? 1.2 : fullTailwindDamage,
    ...(projectileStage === 'main'
      ? {
          scalings: [{
            type: 'source_snapshot_status_threshold',
            statusId: 'tailwind',
            minimumStacks: 3,
            multiplier: fullTailwindDamage / 1.2,
          }] as const,
        }
      : {}),
    triggersOnHitAbilities,
  }
}

function createTailwind(
  naturalExpiration?: 'never',
): ActiveSkillEffectDefinition {
  return {
    effectId: 'gale_tailwind',
    trigger: 'projectile_hit',
    target: SOURCE,
    type: 'apply_status',
    status: {
      statusId: 'tailwind',
      tags: ['buff'],
      durationSeconds: 6,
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

function createSlow(ratio: number): ActiveSkillEffectDefinition {
  return {
    effectId: 'gale_slow',
    trigger: 'projectile_hit',
    condition: {
      type: 'source_snapshot_status_stacks_at_least',
      statusId: 'tailwind',
      stacks: 3,
    },
    target: HIT_TARGETS,
    type: 'apply_status',
    status: {
      statusId: 'gale_slow',
      tags: ['debuff'],
      durationSeconds: 3,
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
    level2: { castSeconds: 0.55 },
    level3: {
      cooldownStatusModifier: {
        statusId: 'tailwind',
        secondsPerStack: -0.2,
      },
      addEffects: [createTailwind()],
    },
    level4: {
      replaceEffects: [createDamage(1.5)],
    },
  },
  branches: {
    A: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.gale_arrow.A
          .presentation,
      level5: {
        addEffects: [
          createFollowUp(
            'gale_spawn_followup_one',
            'main',
            'followup_one',
          ),
          createDamage(0.55, 'followup_one'),
        ],
      },
      level6: {
        replaceEffects: [
          createDamage(0.7, 'followup_one'),
        ],
      },
      level7: {
        replaceEffects: [
          createDamage(0.7, 'followup_one', true),
        ],
      },
      level8: {
        addEffects: [
          createFollowUp(
            'gale_spawn_followup_two',
            'followup_one',
            'followup_two',
          ),
          createDamage(0.45, 'followup_two', true),
        ],
      },
    },
    B: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.gale_arrow.B
          .presentation,
      level5: {
        replaceEffects: [createDamage(1.9)],
      },
      level6: {
        replaceEffects: [createTailwind('never')],
      },
      level7: {
        conditionalCast: {
          castSeconds: 0.4,
          condition: {
            type: 'source_status_stacks_at_least',
            statusId: 'tailwind',
            stacks: 3,
          },
        },
      },
      level8: {
        replaceEffects: [createDamage(2.3)],
      },
    },
    C: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.gale_arrow.C
          .presentation,
      level5: {
        replaceEffects: [createDamage(2.3)],
        addEffects: [
          createSlow(-0.35),
          REMOVE_TAILWIND,
        ],
      },
      level6: {
        replaceEffects: [createDamage(2.9)],
      },
      level7: {
        replaceEffects: [createSlow(-0.45)],
      },
      level8: {
        replaceEffects: [createDamage(3.5)],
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
            distance: 12,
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
