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

function createDirectHeal(
  amountMultiplier: number,
  appliesLowHealthBonus = false,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'emergency_direct_heal',
    trigger: 'cast_complete',
    target: SELECTED_TARGET,
    type: 'heal',
    amountMultiplier,
    ...(appliesLowHealthBonus
      ? {
          targetHealthBonus: {
            belowRatio: 0.35,
            multiplier: 1.4,
          },
        }
      : {}),
  }
}

function createRegeneration(
  effectId: string,
  target: ActiveSkillEffectDefinition['target'],
): ActiveSkillEffectDefinition {
  return {
    effectId,
    trigger: 'cast_complete',
    target,
    type: 'apply_status',
    status: {
      statusId: 'emergency_regeneration',
      tags: ['buff'],
      durationSeconds: 4,
      maximumStacks: 1,
      stackingGroup: 'emergency_regeneration',
      stackingScope: 'per_source_target',
      stackingPolicy: 'refresh_by_source',
      sourceDeathPolicy: 'persist',
      payload: {
        type: 'periodic_heal',
        intervalSeconds: 1,
        healingMultiplierPerTick: 0.15,
      },
    },
  }
}

function createRescueShield(
  amountMultiplier: number,
  durationSeconds: number,
  lethalProtection: boolean,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'emergency_rescue_shield',
    trigger: 'cast_complete',
    condition: {
      type: 'target_initial_health_ratio_below',
      ratio: 0.35,
    },
    target: SELECTED_TARGET,
    type: 'apply_status',
    status: {
      statusId: 'emergency_rescue_shield',
      tags: ['buff'],
      durationSeconds,
      maximumStacks: 1,
      stackingGroup: 'emergency_rescue_shield',
      stackingScope: 'per_source_target',
      stackingPolicy: 'replace',
      sourceDeathPolicy: 'persist',
      payload: {
        type: 'shield',
        amountMultiplier,
        scalingAttribute: 'attack',
        ...(lethalProtection
          ? {
              lethalProtectionId:
                'emergency_rescue_once_per_battle',
            }
          : {}),
      },
    },
  }
}

const SECONDARY_ALLY = {
  type: 'nearby_allies_by_health',
  center: 'selected_target',
  radius: 24,
  distanceMeasurement: 'centers',
  excludeSelectedTarget: true,
  skip: 0,
  count: 1,
} as const

const THIRD_ALLY = {
  ...SECONDARY_ALLY,
  skip: 1,
} as const

function createAdditionalHeal(
  effectId: string,
  amountMultiplier: number,
  target: typeof SECONDARY_ALLY | typeof THIRD_ALLY,
): ActiveSkillEffectDefinition {
  return {
    effectId,
    trigger: 'cast_complete',
    target,
    type: 'heal',
    amountMultiplier,
  }
}

export const EMERGENCY_HEAL_DEFINITION = {
  id: 'emergency_heal',
  displayName: '緊急治療',
  iconId: 'emergency_heal',
  base: {
    cooldownSeconds: 8,
    castSeconds: 0.8,
    targeting: {
      castRangeRatio: 1,
      priority: TARGET_PRIORITIES.lowestHealthAlly,
      lockStrategy: TARGET_LOCK_STRATEGIES.perAction,
      maximumTargetHealthRatio: 0.7,
    },
    controlAccumulation: {
      stun: 'continue',
      sleep: 'continue',
    },
    delivery: {
      type: 'instant',
    },
    effects: [
      createDirectHeal(1.8),
    ],
  },
  fixedUpgrades: {
    level2: {
      castSeconds: 0.6,
    },
    level3: {
      addEffects: [
        createRegeneration(
          'emergency_regeneration',
          SELECTED_TARGET,
        ),
      ],
    },
    level4: {
      replaceEffects: [
        createDirectHeal(1.8, true),
      ],
    },
  },
  branches: {
    A: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.emergency_heal.A
          .presentation,
      level5: {
        addEffects: [
          createRescueShield(1, 4, false),
        ],
      },
      level6: {
        replaceEffects: [
          createRescueShield(1.4, 4, false),
        ],
      },
      level7: {
        replaceEffects: [
          createRescueShield(1.4, 6, false),
        ],
      },
      level8: {
        replaceEffects: [
          createRescueShield(1.4, 6, true),
        ],
      },
    },
    B: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.emergency_heal.B
          .presentation,
      level5: {
        addEffects: [
          createAdditionalHeal(
            'emergency_secondary_heal',
            0.85,
            SECONDARY_ALLY,
          ),
        ],
      },
      level6: {
        replaceEffects: [
          createAdditionalHeal(
            'emergency_secondary_heal',
            1.1,
            SECONDARY_ALLY,
          ),
        ],
      },
      level7: {
        addEffects: [
          createRegeneration(
            'emergency_secondary_regeneration',
            SECONDARY_ALLY,
          ),
        ],
      },
      level8: {
        addEffects: [
          createAdditionalHeal(
            'emergency_third_heal',
            0.7,
            THIRD_ALLY,
          ),
        ],
      },
    },
    C: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.emergency_heal.C
          .presentation,
      level5: {
        cooldownSeconds: 6,
        replaceEffects: [
          createDirectHeal(1.5, true),
        ],
      },
      level6: {
        cooldownSeconds: 5.5,
      },
      level7: {
        castSeconds: 0.35,
      },
      level8: {
        replaceEffects: [
          createDirectHeal(1.8, true),
        ],
        addEffects: [{
          effectId: 'emergency_cooldown_refund',
          trigger: 'cast_complete',
          condition: {
            type: 'target_initial_health_ratio_below',
            ratio: 0.35,
          },
          target: {
            type: 'source',
          },
          type: 'refund_active_skill_cooldown',
          refund: {
            type: 'seconds',
            seconds: 1.5,
          },
        }],
      },
    },
  },
} as const satisfies ActiveSkillDefinition
