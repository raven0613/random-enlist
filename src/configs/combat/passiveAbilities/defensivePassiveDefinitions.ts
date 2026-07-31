import type {
  PassiveAbilityDefinition,
} from './passiveAbilityTypes.ts'

export const ROBUST_PHYSIQUE_DEFINITION = {
  id: 'robust_physique',
  displayName: '強健體魄',
  iconId: 'robust_physique',
  baseEffects: [{
    effectId: 'maximum_health',
    role: 'core',
    type: 'stat_multiplier',
    attribute: 'max_health',
    multiplier: 1.15,
  }],
  upgrades: {
    level2: {
      replaceEffects: [{
        effectId: 'maximum_health',
        role: 'core',
        type: 'stat_multiplier',
        attribute: 'max_health',
        multiplier: 1.18,
      }],
    },
    level3: {
      addEffects: [{
        effectId: 'low_health_recovery',
        role: 'feature',
        type: 'reaction',
        trigger: {
          type: 'self_health_below_after_damage',
          healthRatio: 0.35,
          maximumTriggersPerBattle: 1,
        },
        target: 'source',
        actions: [{
          type: 'heal_max_health_ratio',
          maxHealthRatio: 0.1,
        }],
      }],
    },
    level4: {
      replaceEffects: [{
        effectId: 'maximum_health',
        role: 'core',
        type: 'stat_multiplier',
        attribute: 'max_health',
        multiplier: 1.22,
      }],
    },
    level5: {
      replaceEffects: [{
        effectId: 'low_health_recovery',
        role: 'feature',
        type: 'reaction',
        trigger: {
          type: 'self_health_below_after_damage',
          healthRatio: 0.35,
          maximumTriggersPerBattle: 1,
        },
        target: 'source',
        actions: [{
          type: 'heal_max_health_ratio',
          maxHealthRatio: 0.18,
        }],
      }],
    },
  },
} as const satisfies PassiveAbilityDefinition

export const IRON_STANCE_DEFINITION = {
  id: 'iron_stance',
  displayName: '鐵壁姿態',
  iconId: 'iron_stance',
  baseEffects: [{
    effectId: 'defense',
    role: 'core',
    type: 'stat_multiplier',
    attribute: 'defense',
    multiplier: 1.25,
  }],
  upgrades: {
    level2: {
      replaceEffects: [{
        effectId: 'defense',
        role: 'core',
        type: 'stat_multiplier',
        attribute: 'defense',
        multiplier: 1.3,
      }],
    },
    level3: {
      addEffects: [{
        effectId: 'basic_attack_damage_reduction',
        role: 'feature',
        type: 'reaction',
        trigger: {
          type: 'basic_attack_damage_received',
        },
        target: 'source',
        actions: [{
          type: 'apply_status',
          status: {
            statusId: 'iron_stance_damage_reduction',
            tags: ['buff'],
            durationSeconds: 3,
            maximumStacks: 1,
            stackingGroup: 'iron_stance_damage_reduction',
            stackingScope: 'per_source_target',
            stackingPolicy: 'refresh_by_source',
            sourceDeathPolicy: 'persist',
            payload: {
              type: 'attribute_modifier',
              attribute: 'damage_taken',
              layer: 'passive_damage_taken',
              operation: 'multiplicative',
              ratio: -0.08,
            },
          },
        }],
      }],
    },
    level4: {
      replaceEffects: [{
        effectId: 'defense',
        role: 'core',
        type: 'stat_multiplier',
        attribute: 'defense',
        multiplier: 1.4,
      }],
    },
    level5: {
      replaceEffects: [{
        effectId: 'basic_attack_damage_reduction',
        role: 'feature',
        type: 'reaction',
        trigger: {
          type: 'basic_attack_damage_received',
        },
        target: 'source',
        actions: [{
          type: 'apply_status',
          status: {
            statusId: 'iron_stance_damage_reduction',
            tags: ['buff'],
            durationSeconds: 4,
            maximumStacks: 1,
            stackingGroup: 'iron_stance_damage_reduction',
            stackingScope: 'per_source_target',
            stackingPolicy: 'refresh_by_source',
            sourceDeathPolicy: 'persist',
            payload: {
              type: 'attribute_modifier',
              attribute: 'damage_taken',
              layer: 'passive_damage_taken',
              operation: 'multiplicative',
              ratio: -0.15,
            },
          },
        }],
      }],
    },
  },
} as const satisfies PassiveAbilityDefinition

export const LIGHT_STEP_DEFINITION = {
  id: 'light_step',
  displayName: '輕盈步伐',
  iconId: 'light_step',
  baseEffects: [{
    effectId: 'movement_speed',
    role: 'core',
    type: 'stat_multiplier',
    attribute: 'movement_speed',
    multiplier: 1.15,
  }],
  upgrades: {
    level2: {
      replaceEffects: [{
        effectId: 'movement_speed',
        role: 'core',
        type: 'stat_multiplier',
        attribute: 'movement_speed',
        multiplier: 1.18,
      }],
    },
    level3: {
      addEffects: [{
        effectId: 'movement_damage_reduction',
        role: 'feature',
        type: 'reaction',
        trigger: {
          type: 'autonomous_movement_distance_reached',
          distance: 6,
        },
        target: 'source',
        actions: [{
          type: 'apply_status',
          status: {
            statusId: 'light_step_damage_reduction',
            tags: ['buff'],
            durationSeconds: 3,
            maximumStacks: 1,
            stackingGroup: 'light_step_damage_reduction',
            stackingScope: 'per_source_target',
            stackingPolicy: 'refresh_by_source',
            sourceDeathPolicy: 'persist',
            payload: {
              type: 'attribute_modifier',
              attribute: 'damage_taken',
              layer: 'passive_damage_taken',
              operation: 'multiplicative',
              ratio: -0.2,
            },
          },
        }],
      }],
    },
    level4: {
      replaceEffects: [{
        effectId: 'movement_speed',
        role: 'core',
        type: 'stat_multiplier',
        attribute: 'movement_speed',
        multiplier: 1.22,
      }],
    },
    level5: {
      replaceEffects: [{
        effectId: 'movement_damage_reduction',
        role: 'feature',
        type: 'reaction',
        trigger: {
          type: 'autonomous_movement_distance_reached',
          distance: 6,
        },
        target: 'source',
        actions: [{
          type: 'apply_status',
          status: {
            statusId: 'light_step_damage_reduction',
            tags: ['buff'],
            durationSeconds: 4,
            maximumStacks: 1,
            stackingGroup: 'light_step_damage_reduction',
            stackingScope: 'per_source_target',
            stackingPolicy: 'refresh_by_source',
            sourceDeathPolicy: 'persist',
            payload: {
              type: 'attribute_modifier',
              attribute: 'damage_taken',
              layer: 'passive_damage_taken',
              operation: 'multiplicative',
              ratio: -0.3,
            },
          },
        }],
      }],
    },
  },
} as const satisfies PassiveAbilityDefinition

function createOverflowShield(
  healingRatio: number,
  maximumHealthRatio: number,
  durationSeconds: number,
) {
  return {
    effectId: 'overflow_shield',
    role: 'feature',
    type: 'reaction',
    trigger: {
      type: 'healing_threshold_crossed',
      healthRatio: 0.7,
      internalCooldownSeconds: 4,
    },
    target: 'event_target',
    actions: [{
      type: 'apply_healing_ratio_shield',
      healingRatio,
      maximumHealthRatio,
      durationSeconds,
      statusId: 'overflow_care_shield',
    }],
  } as const
}

export const OVERFLOW_CARE_DEFINITION = {
  id: 'overflow_care',
  displayName: '溢流照護',
  iconId: 'overflow_care',
  baseEffects: [{
    effectId: 'received_healing',
    role: 'core',
    type: 'received_healing_multiplier',
    multiplier: 1.12,
  }],
  upgrades: {
    level2: {
      replaceEffects: [{
        effectId: 'received_healing',
        role: 'core',
        type: 'received_healing_multiplier',
        multiplier: 1.15,
      }],
    },
    level3: {
      addEffects: [createOverflowShield(0.2, 0.06, 4)],
    },
    level4: {
      replaceEffects: [{
        effectId: 'received_healing',
        role: 'core',
        type: 'received_healing_multiplier',
        multiplier: 1.18,
      }],
    },
    level5: {
      replaceEffects: [createOverflowShield(0.35, 0.1, 5)],
    },
  },
} as const satisfies PassiveAbilityDefinition
