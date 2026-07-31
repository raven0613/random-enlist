import type {
  PassiveAbilityDefinition,
} from './passiveAbilityTypes.ts'

export const CALM_FOCUS_DEFINITION = {
  id: 'calm_focus',
  displayName: '沉著專注',
  iconId: 'calm_focus',
  baseEffects: [{
    effectId: 'active_skill_cooldown',
    role: 'core',
    type: 'active_skill_cooldown_multiplier',
    multiplier: 0.92,
  }],
  upgrades: {
    level2: {
      replaceEffects: [{
        effectId: 'active_skill_cooldown',
        role: 'core',
        type: 'active_skill_cooldown_multiplier',
        multiplier: 0.9,
      }],
    },
    level3: {
      addEffects: [{
        effectId: 'active_skill_progress_floor',
        role: 'feature',
        type: 'active_skill_progress_floor',
        ratio: 0.05,
      }],
    },
    level4: {
      replaceEffects: [{
        effectId: 'active_skill_cooldown',
        role: 'core',
        type: 'active_skill_cooldown_multiplier',
        multiplier: 0.88,
      }],
    },
    level5: {
      replaceEffects: [{
        effectId: 'active_skill_progress_floor',
        role: 'feature',
        type: 'active_skill_progress_floor',
        ratio: 0.1,
      }],
    },
  },
} as const satisfies PassiveAbilityDefinition

export const RESCUE_INSTINCT_DEFINITION = {
  id: 'rescue_instinct',
  displayName: '救援本能',
  iconId: 'rescue_instinct',
  baseEffects: [{
    effectId: 'first_ally_rescue',
    role: 'core',
    type: 'reaction',
    trigger: {
      type: 'other_ally_health_below_after_damage',
      healthRatio: 0.35,
      maximumTriggersPerBattle: 1,
    },
    target: 'event_target',
    actions: [{
      type: 'apply_status',
      status: {
        statusId: 'rescue_instinct_shield',
        tags: ['buff'],
        durationSeconds: 4,
        maximumStacks: 1,
        stackingGroup: 'rescue_instinct_shield',
        stackingScope: 'per_source_target',
        stackingPolicy: 'refresh_by_source',
        sourceDeathPolicy: 'persist',
        payload: {
          type: 'shield',
          amountMultiplier: 1.8,
          scalingAttribute: 'defense',
        },
      },
    }],
  }],
  upgrades: {
    level2: {
      replaceEffects: [{
        effectId: 'first_ally_rescue',
        role: 'core',
        type: 'reaction',
        trigger: {
          type: 'other_ally_health_below_after_damage',
          healthRatio: 0.35,
          maximumTriggersPerBattle: 1,
        },
        target: 'event_target',
        actions: [{
          type: 'apply_status',
          status: {
            statusId: 'rescue_instinct_shield',
            tags: ['buff'],
            durationSeconds: 4,
            maximumStacks: 1,
            stackingGroup: 'rescue_instinct_shield',
            stackingScope: 'per_source_target',
            stackingPolicy: 'refresh_by_source',
            sourceDeathPolicy: 'persist',
            payload: {
              type: 'shield',
              amountMultiplier: 2.3,
              scalingAttribute: 'defense',
            },
          },
        }],
      }],
    },
    level3: {
      addEffects: [{
        effectId: 'rescue_skill_progress',
        role: 'feature',
        type: 'reaction',
        trigger: {
          type: 'other_ally_health_below_after_damage',
          healthRatio: 0.35,
          maximumTriggersPerBattle: 1,
        },
        target: 'source',
        actions: [{
          type: 'grant_active_skill_progress',
          ratio: 0.15,
        }],
      }],
    },
    level4: {
      replaceEffects: [{
        effectId: 'first_ally_rescue',
        role: 'core',
        type: 'reaction',
        trigger: {
          type: 'other_ally_health_below_after_damage',
          healthRatio: 0.35,
          maximumTriggersPerBattle: 1,
        },
        target: 'event_target',
        actions: [
          {
            type: 'apply_status',
            status: {
              statusId: 'rescue_instinct_shield',
              tags: ['buff'],
              durationSeconds: 4,
              maximumStacks: 1,
              stackingGroup: 'rescue_instinct_shield',
              stackingScope: 'per_source_target',
              stackingPolicy: 'refresh_by_source',
              sourceDeathPolicy: 'persist',
              payload: {
                type: 'shield',
                amountMultiplier: 3,
                scalingAttribute: 'defense',
              },
            },
          },
        ],
      }],
    },
    level5: {
      replaceEffects: [{
        effectId: 'rescue_skill_progress',
        role: 'feature',
        type: 'reaction',
        trigger: {
          type: 'other_ally_health_below_after_damage',
          healthRatio: 0.35,
          maximumTriggersPerBattle: 1,
        },
        target: 'source',
        actions: [{
          type: 'grant_active_skill_progress',
          ratio: 0.3,
        }],
      }],
    },
  },
} as const satisfies PassiveAbilityDefinition

function createMomentumReaction(
  effectId: string,
  role: 'core' | 'feature',
  progressRatio: number,
  internalCooldownSeconds: number,
  minimumMovedTargets?: number,
) {
  return {
    effectId,
    role,
    type: 'reaction',
    trigger: {
      type: 'other_ally_forced_displacement',
      internalCooldownSeconds,
    },
    target: 'source',
    actions: [{
      type: 'grant_active_skill_progress',
      ratio: progressRatio,
      minimumMovedTargets,
    }],
  } as const
}

export const MOMENTUM_RECOVERY_DEFINITION = {
  id: 'momentum_recovery',
  displayName: '動能回收',
  iconId: 'momentum_recovery',
  baseEffects: [createMomentumReaction(
    'displacement_progress',
    'core',
    0.06,
    4.5,
  )],
  upgrades: {
    level2: {
      replaceEffects: [createMomentumReaction(
        'displacement_progress',
        'core',
        0.07,
        4.5,
      )],
    },
    level3: {
      replaceEffects: [createMomentumReaction(
        'displacement_progress',
        'core',
        0.07,
        4,
      )],
      addEffects: [createMomentumReaction(
        'multi_displacement_progress',
        'feature',
        0.02,
        4,
        2,
      )],
    },
    level4: {
      replaceEffects: [createMomentumReaction(
        'displacement_progress',
        'core',
        0.1,
        4,
      )],
    },
    level5: {
      replaceEffects: [
        createMomentumReaction(
          'displacement_progress',
          'core',
          0.1,
          3.5,
        ),
        createMomentumReaction(
          'multi_displacement_progress',
          'feature',
          0.04,
          3.5,
          2,
        ),
      ],
    },
  },
} as const satisfies PassiveAbilityDefinition
