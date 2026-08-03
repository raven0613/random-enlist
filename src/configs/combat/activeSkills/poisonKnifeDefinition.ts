import {
  TARGET_LOCK_STRATEGIES,
  TARGET_PRIORITIES,
} from '../targeting.ts'
import type {
  ActiveSkillDefinition,
  ActiveSkillEffectCondition,
  ActiveSkillEffectDefinition,
} from './activeSkillTypes.ts'
import {
  ACTIVE_SKILL_BRANCH_DEFINITIONS,
} from './activeSkillBranchDefinitions.ts'

const HIT_TARGETS = { type: 'hit_targets' } as const
const KNIFE_POISON_ID = 'knife_poison'
const POISON_DURATION_SECONDS = 6
const POISON_MAXIMUM_STACKS = 6
const LATENT_POISON_MAXIMUM_STACKS = 4

function createDirectDamage(
  damageMultiplier: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'poison_knife_damage',
    trigger: 'projectile_hit',
    target: HIT_TARGETS,
    type: 'damage',
    damageMultiplier,
  }
}

function createPoison(
  effectId: string,
  damageMultiplierPerTick: number,
  maximumStacks: number,
  condition?: ActiveSkillEffectCondition,
): ActiveSkillEffectDefinition {
  return {
    effectId,
    trigger: 'projectile_hit',
    condition,
    target: HIT_TARGETS,
    type: 'apply_status',
    status: {
      statusId: KNIFE_POISON_ID,
      tags: ['debuff', 'damage_over_time'],
      durationSeconds: POISON_DURATION_SECONDS,
      maximumStacks,
      stackingGroup: KNIFE_POISON_ID,
      stackingScope: 'per_source_target',
      stackingPolicy: 'independent_stack_refresh_by_source',
      sourceDeathPolicy: 'persist',
      payload: {
        type: 'periodic_damage',
        intervalSeconds: 1,
        damageMultiplierPerTick,
      },
    },
  }
}

function createSecondPoison(
  damageMultiplierPerTick: number,
  maximumStacks: number,
): ActiveSkillEffectDefinition {
  return createPoison(
    'knife_poison_second_layer',
    damageMultiplierPerTick,
    maximumStacks,
    {
      type: 'target_initial_status_stacks_at_least',
      statusId: KNIFE_POISON_ID,
      stacks: 1,
      source: 'effect_source',
    },
  )
}

function createCorrosion(
  effectId: string,
  statusId: string,
  attribute:
    | 'defense'
    | 'basic_attack_damage_dealt'
    | 'damage_taken',
  ratio: number,
  requiredStacks = 4,
): ActiveSkillEffectDefinition {
  return {
    effectId,
    trigger: 'after_skill_damage',
    condition: {
      type: 'target_status_stacks_at_least',
      statusId: KNIFE_POISON_ID,
      stacks: requiredStacks,
      source: 'effect_source',
    },
    target: HIT_TARGETS,
    type: 'apply_status',
    status: {
      statusId,
      tags: ['debuff'],
      durationSeconds: POISON_DURATION_SECONDS,
      maximumStacks: 1,
      stackingGroup: statusId,
      stackingScope: 'per_source_target',
      stackingPolicy: 'refresh_by_source',
      sourceDeathPolicy: 'persist',
      payload: {
        type: 'attribute_modifier',
        attribute,
        layer: statusId,
        operation: 'highest',
        ratio,
      },
    },
  }
}

const LATENT_COUNTDOWN = {
  effectId: 'start_latent_poison_countdown',
  trigger: 'status_reaches_max_stacks',
  triggerStatusId: KNIFE_POISON_ID,
  target: HIT_TARGETS,
  type: 'apply_status',
  status: {
    statusId: 'latent_poison_countdown',
    tags: ['debuff'],
    durationSeconds: 3,
    maximumStacks: 1,
    stackingGroup: 'latent_poison_countdown',
    stackingScope: 'per_source_target',
    stackingPolicy: 'independent',
    sourceDeathPolicy: 'persist',
    payload: { type: 'marker' },
  },
} as const satisfies ActiveSkillEffectDefinition

function createLatentDetonation(
  damageMultiplierPerSnapshotStack: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'latent_poison_detonation',
    trigger: 'status_expired',
    triggerStatusId: 'latent_poison_countdown',
    target: HIT_TARGETS,
    type: 'consume_statuses_for_damage',
    statusId: KNIFE_POISON_ID,
    source: 'effect_source',
    damageMultiplierPerSnapshotStack,
  }
}

function createPoisonTransfer(
  maximumStacksToTransfer: number,
  maximumDistance: number,
  durationSeconds: number,
  maximumTransfers: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'flowing_poison_transfer',
    trigger: 'target_defeated',
    triggerStatusId: KNIFE_POISON_ID,
    target: {
      type: 'nearest_enemy_to_hit_target',
      maximumDistance,
    },
    type: 'transfer_statuses',
    statusId: KNIFE_POISON_ID,
    source: 'effect_source',
    maximumStacksToTransfer,
    maximumTargetStacks: POISON_MAXIMUM_STACKS,
    durationSeconds,
    maximumTransfers,
  }
}

export const POISON_KNIFE_DEFINITION = {
  id: 'poison_knife',
  displayName: '毒刀',
  iconId: 'poison_knife',
  base: {
    cooldownSeconds: 3.5,
    castSeconds: 0.5,
    targeting: {
      castRangeRatio: 0.5,
      priority: TARGET_PRIORITIES.nearestEnemy,
      lockStrategy: TARGET_LOCK_STRATEGIES.perAction,
    },
    controlAccumulation: {
      stun: 'continue',
      sleep: 'continue',
    },
    delivery: {
      type: 'projectile',
      speed: 56,
      collisionWidth: 1,
      maximumDistance: 100,
      maximumLifetimeSeconds: 2.5,
      interception: 'first_valid_unit',
    },
    effects: [
      createDirectDamage(0.6),
      createPoison('knife_poison_first_layer', 0.08, 5),
    ],
  },
  fixedUpgrades: {
    level2: {
      replaceEffects: [
        createDirectDamage(1.5),
        createPoison('knife_poison_first_layer', 0.18, 5),
      ],
    },
    level3: {
      replaceEffects: [createDirectDamage(1.9)],
      addEffects: [createSecondPoison(0.22, 5)],
    },
    level4: {
      cooldownSeconds: 3,
      replaceEffects: [
        createDirectDamage(2.5),
        createPoison(
          'knife_poison_first_layer',
          0.25,
          POISON_MAXIMUM_STACKS,
        ),
        createSecondPoison(0.25, POISON_MAXIMUM_STACKS),
      ],
    },
  },
  branches: {
    A: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.poison_knife.A
          .presentation,
      level5: {
        replaceEffects: [createDirectDamage(3)],
        addEffects: [
          createCorrosion(
            'corrosion_defense',
            'corrosion_defense',
            'defense',
            -0.18,
            2,
          ),
        ],
      },
      level6: {
        replaceEffects: [
          createDirectDamage(3.6),
          createCorrosion(
            'corrosion_defense',
            'corrosion_defense',
            'defense',
            -0.28,
            2,
          ),
        ],
      },
      level7: {
        replaceEffects: [createDirectDamage(4.3)],
        addEffects: [
          createCorrosion(
            'corrosion_basic_attack',
            'corrosion_basic_attack',
            'basic_attack_damage_dealt',
            -0.22,
            2,
          ),
        ],
      },
      level8: {
        cooldownSeconds: 2.1,
        replaceEffects: [
          createDirectDamage(5.2),
          createCorrosion(
            'corrosion_defense',
            'corrosion_defense',
            'defense',
            -0.38,
            2,
          ),
        ],
        addEffects: [
          createCorrosion(
            'corrosion_vulnerability',
            'corrosion_vulnerability',
            'damage_taken',
            0.18,
            2,
          ),
        ],
      },
    },
    B: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.poison_knife.B
          .presentation,
      level5: {
        replaceEffects: [
          createDirectDamage(3),
          createPoison(
            'knife_poison_first_layer',
            0.17,
            LATENT_POISON_MAXIMUM_STACKS,
          ),
          createSecondPoison(0.17, LATENT_POISON_MAXIMUM_STACKS),
        ],
        addEffects: [
          LATENT_COUNTDOWN,
          createLatentDetonation(0.75),
        ],
      },
      level6: {
        replaceEffects: [
          createDirectDamage(3.6),
          createPoison(
            'knife_poison_first_layer',
            0.22,
            LATENT_POISON_MAXIMUM_STACKS,
          ),
          createSecondPoison(0.22, LATENT_POISON_MAXIMUM_STACKS),
        ],
      },
      level7: {
        replaceEffects: [
          createDirectDamage(4.3),
          createLatentDetonation(1.3),
        ],
      },
      level8: {
        cooldownSeconds: 2.1,
        replaceEffects: [
          createDirectDamage(5.2),
          createLatentDetonation(2.1),
        ],
        addEffects: [{
          effectId: 'latent_poison_early_detonation',
          trigger: 'target_defeated',
          triggerStatusId: 'latent_poison_countdown',
          target: HIT_TARGETS,
          type: 'consume_statuses_for_damage',
          statusId: KNIFE_POISON_ID,
          source: 'effect_source',
          damageMultiplierPerSnapshotStack: 2.1,
          defeatedTargetMultiplier: 0.5,
        }],
      },
    },
    C: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.poison_knife.C
          .presentation,
      level5: {
        replaceEffects: [createDirectDamage(4.5)],
        addEffects: [createPoisonTransfer(5, 50, 6, 1)],
      },
      level6: {
        replaceEffects: [
          createDirectDamage(6),
          createPoisonTransfer(6, 60, 7, 2),
        ],
      },
      level7: {
        cooldownSeconds: 2.1,
        replaceEffects: [
          createDirectDamage(8),
          createPoisonTransfer(6, 70, 8, 3),
        ],
      },
      level8: {
        replaceEffects: [
          createDirectDamage(12),
          createPoisonTransfer(6, 85, 9, 3),
        ],
      },
    },
  },
} as const satisfies ActiveSkillDefinition
