import type {
  PassiveAbilityDefinition,
  PassiveDamageKind,
} from './passiveAbilityTypes.ts'

const ALL_DAMAGE_KINDS = [
  'basic_attack',
  'active_skill',
  'periodic',
  'area',
  'passive',
] as const satisfies readonly PassiveDamageKind[]

export const PRECISION_CALIBRATION_DEFINITION = {
  id: 'precision_calibration',
  displayName: '精密校準',
  iconId: 'precision_calibration',
  baseEffects: [{
    effectId: 'active_skill_damage',
    role: 'core',
    type: 'active_skill_damage_multiplier',
    multiplier: 1.12,
  }],
  upgrades: {
    level2: {
      replaceEffects: [{
        effectId: 'active_skill_damage',
        role: 'core',
        type: 'active_skill_damage_multiplier',
        multiplier: 1.15,
      }],
    },
    level3: {
      addEffects: [{
        effectId: 'next_basic_attack_damage',
        role: 'feature',
        type: 'reaction',
        trigger: {
          type: 'next_basic_attack_after_active_skill',
        },
        target: 'event_target',
        actions: [{
          type: 'damage',
          attackMultiplier: 0.35,
        }],
      }],
    },
    level4: {
      replaceEffects: [{
        effectId: 'active_skill_damage',
        role: 'core',
        type: 'active_skill_damage_multiplier',
        multiplier: 1.18,
      }],
    },
    level5: {
      replaceEffects: [{
        effectId: 'next_basic_attack_damage',
        role: 'feature',
        type: 'reaction',
        trigger: {
          type: 'next_basic_attack_after_active_skill',
        },
        target: 'event_target',
        actions: [{
          type: 'damage',
          attackMultiplier: 0.7,
        }],
      }],
    },
  },
} as const satisfies PassiveAbilityDefinition

export const SKILLED_HANDS_DEFINITION = {
  id: 'skilled_hands',
  displayName: '熟練雙手',
  iconId: 'skilled_hands',
  baseEffects: [{
    effectId: 'attack_speed',
    role: 'core',
    type: 'stat_multiplier',
    attribute: 'attacks_per_second',
    multiplier: 1.1,
  }],
  upgrades: {
    level2: {
      replaceEffects: [{
        effectId: 'attack_speed',
        role: 'core',
        type: 'stat_multiplier',
        attribute: 'attacks_per_second',
        multiplier: 1.12,
      }],
    },
    level3: {
      addEffects: [{
        effectId: 'fourth_basic_attack_damage',
        role: 'feature',
        type: 'reaction',
        trigger: {
          type: 'every_nth_basic_attack',
          count: 4,
        },
        target: 'event_target',
        actions: [{
          type: 'damage',
          attackMultiplier: 0.4,
        }],
      }],
    },
    level4: {
      replaceEffects: [{
        effectId: 'attack_speed',
        role: 'core',
        type: 'stat_multiplier',
        attribute: 'attacks_per_second',
        multiplier: 1.15,
      }],
    },
    level5: {
      replaceEffects: [{
        effectId: 'fourth_basic_attack_damage',
        role: 'feature',
        type: 'reaction',
        trigger: {
          type: 'every_nth_basic_attack',
          count: 4,
        },
        target: 'event_target',
        actions: [{
          type: 'damage',
          attackMultiplier: 0.65,
        }],
      }],
    },
  },
} as const satisfies PassiveAbilityDefinition

export const VICTORY_PURSUIT_DEFINITION = {
  id: 'victory_pursuit',
  displayName: '乘勝追擊',
  iconId: 'victory_pursuit',
  baseEffects: [{
    effectId: 'low_health_damage',
    role: 'core',
    type: 'damage_multiplier',
    damageKinds: ALL_DAMAGE_KINDS,
    multiplier: 1.15,
    condition: {
      type: 'target_health_ratio_below',
      ratio: 0.35,
    },
  }],
  upgrades: {
    level2: {
      replaceEffects: [{
        effectId: 'low_health_damage',
        role: 'core',
        type: 'damage_multiplier',
        damageKinds: ALL_DAMAGE_KINDS,
        multiplier: 1.18,
        condition: {
          type: 'target_health_ratio_below',
          ratio: 0.35,
        },
      }],
    },
    level3: {
      addEffects: [{
        effectId: 'defeat_skill_progress',
        role: 'feature',
        type: 'reaction',
        trigger: {
          type: 'target_defeated',
          maximumTriggersPerAction: 1,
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
        effectId: 'low_health_damage',
        role: 'core',
        type: 'damage_multiplier',
        damageKinds: ALL_DAMAGE_KINDS,
        multiplier: 1.22,
        condition: {
          type: 'target_health_ratio_below',
          ratio: 0.35,
        },
      }],
    },
    level5: {
      replaceEffects: [{
        effectId: 'defeat_skill_progress',
        role: 'feature',
        type: 'reaction',
        trigger: {
          type: 'target_defeated',
          maximumTriggersPerAction: 1,
        },
        target: 'source',
        actions: [{
          type: 'grant_active_skill_progress',
          ratio: 0.25,
        }],
      }],
    },
  },
} as const satisfies PassiveAbilityDefinition
