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

const SELECTED_TARGET = {
  type: 'selected_target',
} as const

const EXPOSE_SCALING = {
  type: 'target_status_stacks',
  statusId: 'expose',
  multiplierPerStack: 0.12,
  source: 'effect_source',
} as const

function createMainDamage(
  damageMultiplier: number,
  extraScalings: Extract<
    ActiveSkillEffectDefinition,
    { readonly type: 'damage' }
  >['scalings'] = [],
  exposeMultiplierPerStack = 0.12,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'expose_main_damage',
    trigger: 'cast_complete',
    target: SELECTED_TARGET,
    type: 'damage',
    damageMultiplier,
    scalings: [
      {
        ...EXPOSE_SCALING,
        multiplierPerStack: exposeMultiplierPerStack,
      },
      ...extraScalings,
    ],
  }
}

function createExpose(
  maximumStacks: number,
  trigger: 'cast_complete' | 'after_skill_damage',
): ActiveSkillEffectDefinition {
  return {
    effectId: 'expose_marker',
    trigger,
    target: SELECTED_TARGET,
    type: 'apply_status',
    status: {
      statusId: 'expose',
      tags: ['debuff'],
      durationSeconds: 6,
      maximumStacks,
      stackingGroup: 'expose',
      stackingScope: 'per_source_target',
      stackingPolicy: 'stack_by_source',
      sourceDeathPolicy: 'persist',
      payload: {
        type: 'marker',
      },
    },
  }
}

function createAdditionalStrike(
  effectId: string,
  damageMultiplier: number,
  triggersOnHitAbilities: boolean,
  requiredStacks = 3,
): ActiveSkillEffectDefinition {
  return {
    effectId,
    trigger: 'cast_complete',
    condition: {
      type: 'target_status_stacks_at_least',
      statusId: 'expose',
      stacks: requiredStacks,
      source: 'effect_source',
    },
    target: SELECTED_TARGET,
    type: 'damage',
    damageMultiplier,
    triggersOnHitAbilities,
  }
}

function createParry(
  durationSeconds: number,
  ratio: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'expose_parry',
    trigger: 'cast_complete',
    target: { type: 'source' },
    type: 'apply_status',
    status: {
      statusId: 'expose_parry',
      tags: ['buff'],
      durationSeconds,
      maximumStacks: 1,
      stackingGroup: 'expose_parry',
      stackingScope: 'per_source_target',
      stackingPolicy: 'replace',
      sourceDeathPolicy: 'persist',
      payload: {
        type: 'attribute_modifier',
        attribute: 'basic_attack_damage_taken',
        layer: 'expose_parry',
        operation: 'highest',
        ratio,
      },
    },
  }
}

function createCounter(
  damageMultiplier: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'expose_counter',
    trigger: 'source_hit_by_basic',
    condition: {
      type: 'source_initial_status_exists',
      statusId: 'expose_parry',
    },
    target: { type: 'hit_targets' },
    type: 'damage',
    damageMultiplier,
  }
}

const REMOVE_PARRY = {
  effectId: 'expose_remove_parry',
  trigger: 'source_hit_by_basic',
  condition: {
    type: 'source_initial_status_exists',
    statusId: 'expose_parry',
  },
  target: { type: 'source' },
  type: 'remove_status',
  statusId: 'expose_parry',
} as const satisfies ActiveSkillEffectDefinition

export const EXPOSE_THRUST_DEFINITION = {
  id: 'expose_thrust',
  displayName: '破綻刺擊',
  iconId: 'expose_thrust',
  base: {
    cooldownSeconds: 3.2,
    castSeconds: 0.35,
    targeting: {
      castRangeRatio: 0.09,
      priority: TARGET_PRIORITIES.nearestEnemy,
      lockStrategy: TARGET_LOCK_STRATEGIES.perAction,
    },
    controlAccumulation: {
      stun: 'continue',
      sleep: 'continue',
    },
    delivery: { type: 'instant' },
    effects: [{
      effectId: 'expose_main_damage',
      trigger: 'cast_complete',
      target: SELECTED_TARGET,
      type: 'damage',
      damageMultiplier: 1.45,
    }],
  },
  fixedUpgrades: {
    level2: {
      castSeconds: 0.15,
      replaceEffects: [createMainDamage(2.2)],
    },
    level3: {
      replaceEffects: [createMainDamage(3, [], 0.2)],
      addEffects: [createExpose(2, 'cast_complete')],
    },
    level4: {
      replaceEffects: [
        createMainDamage(4.2, [], 0.3),
        createExpose(3, 'cast_complete'),
      ],
    },
  },
  branches: {
    A: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.expose_thrust.A
          .presentation,
      level5: {
        replaceEffects: [
          createMainDamage(5.5, [], 0.35),
          createExpose(3, 'after_skill_damage'),
        ],
        addEffects: [
          createAdditionalStrike('expose_second_strike', 2, false, 2),
        ],
      },
      level6: {
        cooldownSeconds: 2.4,
        replaceEffects: [
          createMainDamage(7.5, [], 0.4),
          createAdditionalStrike('expose_second_strike', 4, false, 2),
        ],
      },
      level7: {
        cooldownSeconds: 1.8,
        replaceEffects: [
          createMainDamage(10, [], 0.45),
          createAdditionalStrike('expose_second_strike', 6, true, 2),
        ],
      },
      level8: {
        cooldownSeconds: 1.2,
        replaceEffects: [
          createMainDamage(15, [], 0.55),
          createAdditionalStrike('expose_second_strike', 8, true, 2),
        ],
        addEffects: [
          createAdditionalStrike('expose_third_strike', 5, true, 2),
        ],
      },
    },
    B: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.expose_thrust.B
          .presentation,
      level5: {
        replaceEffects: [
          createMainDamage(6, [{
            type: 'target_missing_health',
            additionalMultiplierAtZeroHealth: 0.8,
            maximumAdditionalMultiplier: 0.6,
          }]),
        ],
      },
      level6: {
        replaceEffects: [
          createMainDamage(9, [{
            type: 'target_missing_health',
            additionalMultiplierAtZeroHealth: 1.2,
            maximumAdditionalMultiplier: 0.9,
          }]),
        ],
      },
      level7: {
        replaceEffects: [
          createMainDamage(13, [{
            type: 'target_missing_health',
            additionalMultiplierAtZeroHealth: 1.6,
            maximumAdditionalMultiplier: 1.2,
          }]),
        ],
        conditionalCast: {
          castSeconds: 0.1,
          condition: {
            type: 'target_health_ratio_below',
            ratio: 0.55,
          },
        },
      },
      level8: {
        cooldownSeconds: 2.2,
        replaceEffects: [
          createMainDamage(20, [{
            type: 'target_missing_health',
            additionalMultiplierAtZeroHealth: 2.5,
            maximumAdditionalMultiplier: 2,
          }]),
        ],
        addEffects: [
          {
            effectId: 'expose_execute_damage',
            trigger: 'cast_complete',
            condition: {
              type: 'target_initial_health_ratio_below',
              ratio: 0.55,
            },
            target: SELECTED_TARGET,
            type: 'damage',
            damageMultiplier: 8,
          },
          {
            effectId: 'expose_execute_refund',
            trigger: 'target_defeated',
            target: { type: 'source' },
            type: 'refund_active_skill_cooldown',
            refund: {
              type: 'cooldown_ratio',
              ratio: 0.75,
            },
          },
        ],
      },
    },
    C: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.expose_thrust.C
          .presentation,
      level5: {
        replaceEffects: [createMainDamage(5.5, [], 0.35)],
        addEffects: [
          createParry(2, -0.4),
          createCounter(0.9),
          REMOVE_PARRY,
        ],
      },
      level6: {
        replaceEffects: [
          createMainDamage(7.5, [], 0.4),
          createParry(2.5, -0.5),
          createCounter(1.2),
        ],
      },
      level7: {
        cooldownSeconds: 2.5,
        replaceEffects: [createMainDamage(10, [], 0.45)],
        addEffects: [{
          effectId: 'expose_counter_slow',
          trigger: 'source_hit_by_basic',
          condition: {
            type: 'source_initial_status_exists',
            statusId: 'expose_parry',
          },
          target: { type: 'hit_targets' },
          type: 'apply_status',
          status: {
            statusId: 'expose_counter_slow',
            tags: ['debuff'],
            durationSeconds: 5,
            maximumStacks: 1,
            stackingGroup: 'expose_counter_slow',
            stackingScope: 'per_source_target',
            stackingPolicy: 'highest',
            sourceDeathPolicy: 'persist',
            payload: {
              type: 'attribute_modifier',
              attribute: 'attacks_per_second',
              layer: 'expose_counter_slow',
              operation: 'highest',
              ratio: -0.4,
            },
          },
        }],
      },
      level8: {
        cooldownSeconds: 1.8,
        replaceEffects: [
          createMainDamage(15, [], 0.55),
          createParry(3, -0.65),
          createCounter(1.6),
        ],
      },
    },
  },
} as const satisfies ActiveSkillDefinition
