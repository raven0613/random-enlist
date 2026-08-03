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
  lowHealthRatio = 0.5,
  lowHealthMultiplier = 1.6,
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
            belowRatio: lowHealthRatio,
            multiplier: lowHealthMultiplier,
          },
        }
      : {}),
  }
}

function createRegeneration(
  effectId: string,
  target: ActiveSkillEffectDefinition['target'],
  healingMultiplierPerTick = 0.22,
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
        healingMultiplierPerTick,
      },
    },
  }
}

function createRescueShield(
  amountMultiplier: number,
  durationSeconds: number,
  lethalProtection: boolean,
  healthRatioThreshold = 0.5,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'emergency_rescue_shield',
    trigger: 'cast_complete',
    condition: {
      type: 'target_initial_health_ratio_below',
      ratio: healthRatioThreshold,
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

const TWO_OTHER_ALLIES = {
  ...SECONDARY_ALLY,
  count: 2,
} as const

const THREE_OTHER_ALLIES = {
  ...SECONDARY_ALLY,
  count: 3,
} as const

function createAdditionalHeal(
  effectId: string,
  amountMultiplier: number,
  target: ActiveSkillEffectDefinition['target'],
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
      cooldownSeconds: 6,
      castSeconds: 0.5,
      replaceEffects: [createDirectHeal(3)],
    },
    level3: {
      cooldownSeconds: 4.8,
      replaceEffects: [createDirectHeal(5)],
      addEffects: [
        createRegeneration(
          'emergency_regeneration',
          SELECTED_TARGET,
          0.45,
        ),
      ],
    },
    level4: {
      cooldownSeconds: 4,
      replaceEffects: [
        createDirectHeal(8, true, 0.6, 2),
      ],
    },
  },
  branches: {
    A: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.emergency_heal.A
          .presentation,
      level5: {
        cooldownSeconds: 4,
        replaceEffects: [createDirectHeal(12, true, 0.65, 2)],
        addEffects: [
          createRescueShield(4, 5, false, 0.65),
        ],
      },
      level6: {
        cooldownSeconds: 3,
        replaceEffects: [
          createDirectHeal(18, true, 0.7, 2.2),
          createRescueShield(8, 6, false, 0.7),
        ],
      },
      level7: {
        cooldownSeconds: 2.2,
        replaceEffects: [
          createDirectHeal(27, true, 0.75, 2.4),
          createRescueShield(14, 7, false, 0.75),
        ],
      },
      level8: {
        cooldownSeconds: 1.5,
        replaceEffects: [
          createDirectHeal(40, true, 0.8, 2.6),
          createRescueShield(24, 8, true, 0.8),
        ],
      },
    },
    B: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.emergency_heal.B
          .presentation,
      level5: {
        cooldownSeconds: 4,
        replaceEffects: [createDirectHeal(12, true, 0.65, 2)],
        addEffects: [
          createAdditionalHeal(
            'emergency_secondary_heal',
            4,
            SECONDARY_ALLY,
          ),
          createRescueShield(5, 5, false, 0.7),
        ],
      },
      level6: {
        cooldownSeconds: 3,
        replaceEffects: [
          createDirectHeal(18, true, 0.7, 2.2),
          createAdditionalHeal(
            'emergency_secondary_heal',
            8,
            TWO_OTHER_ALLIES,
          ),
          createRescueShield(10, 6, false, 0.75),
        ],
      },
      level7: {
        cooldownSeconds: 2.2,
        replaceEffects: [
          createDirectHeal(27, true, 0.75, 2.4),
          createAdditionalHeal(
            'emergency_secondary_heal',
            14,
            TWO_OTHER_ALLIES,
          ),
          createRescueShield(22, 7, false, 0.8),
        ],
        addEffects: [
          createRegeneration(
            'emergency_secondary_regeneration',
            TWO_OTHER_ALLIES,
            0.8,
          ),
        ],
      },
      level8: {
        cooldownSeconds: 1.5,
        replaceEffects: [
          createDirectHeal(40, true, 0.8, 2.6),
          createAdditionalHeal(
            'emergency_secondary_heal',
            22,
            THREE_OTHER_ALLIES,
          ),
          createRescueShield(45, 8, true, 0.9),
          createRegeneration(
            'emergency_secondary_regeneration',
            THREE_OTHER_ALLIES,
            2,
          ),
        ],
      },
    },
    C: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.emergency_heal.C
          .presentation,
      level5: {
        cooldownSeconds: 4,
        replaceEffects: [
          createDirectHeal(10, true, 0.65, 2),
        ],
        addEffects: [
          createRescueShield(5, 4, false, 0.7),
        ],
      },
      level6: {
        cooldownSeconds: 2.8,
        replaceEffects: [
          createDirectHeal(15, true, 0.7, 2.2),
          createRescueShield(12, 5, false, 0.75),
        ],
      },
      level7: {
        cooldownSeconds: 1.3,
        castSeconds: 0.2,
        replaceEffects: [
          createDirectHeal(22, true, 0.75, 2.4),
          createRescueShield(28, 6, false, 0.8),
        ],
      },
      level8: {
        cooldownSeconds: 0.8,
        replaceEffects: [
          createDirectHeal(34, true, 0.8, 2.6),
          createRescueShield(65, 8, true, 0.9),
        ],
        addEffects: [{
          effectId: 'emergency_cooldown_refund',
          trigger: 'cast_complete',
          condition: {
            type: 'target_initial_health_ratio_below',
            ratio: 0.5,
          },
          target: {
            type: 'source',
          },
          type: 'refund_active_skill_cooldown',
          refund: {
            type: 'seconds',
            seconds: 0.8,
          },
        }],
      },
    },
  },
} as const satisfies ActiveSkillDefinition
