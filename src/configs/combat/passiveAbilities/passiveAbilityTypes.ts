import type {
  StatusDefinition,
} from '../statuses.ts'

export type PassiveAbilityEffectRole = 'core' | 'feature'

export type PassiveDamageKind =
  | 'basic_attack'
  | 'active_skill'
  | 'periodic'
  | 'area'
  | 'passive'

interface PassiveAbilityEffectDefinitionBase {
  readonly effectId: string
  readonly role: PassiveAbilityEffectRole
}

export type PassiveAbilityModifierDefinition =
  | PassiveAbilityEffectDefinitionBase & {
      readonly type: 'stat_multiplier'
      readonly attribute:
        | 'max_health'
        | 'defense'
        | 'attacks_per_second'
        | 'movement_speed'
      readonly multiplier: number
    }
  | PassiveAbilityEffectDefinitionBase & {
      readonly type: 'active_skill_cooldown_multiplier'
      readonly multiplier: number
    }
  | PassiveAbilityEffectDefinitionBase & {
      readonly type: 'active_skill_damage_multiplier'
      readonly multiplier: number
    }
  | PassiveAbilityEffectDefinitionBase & {
      readonly type: 'damage_multiplier'
      readonly damageKinds: readonly PassiveDamageKind[]
      readonly multiplier: number
      readonly condition: {
        readonly type: 'target_health_ratio_below'
        readonly ratio: number
      }
    }
  | PassiveAbilityEffectDefinitionBase & {
      readonly type: 'active_skill_progress_floor'
      readonly ratio: number
    }
  | PassiveAbilityEffectDefinitionBase & {
      readonly type: 'received_healing_multiplier'
      readonly multiplier: number
    }

export type PassiveAbilityReactionTrigger =
  | {
      readonly type: 'next_basic_attack_after_active_skill'
    }
  | {
      readonly type: 'every_nth_basic_attack'
      readonly count: number
    }
  | {
      readonly type: 'self_health_below_after_damage'
      readonly healthRatio: number
      readonly maximumTriggersPerBattle: 1
    }
  | {
      readonly type: 'basic_attack_damage_received'
    }
  | {
      readonly type: 'autonomous_movement_distance_reached'
      readonly distance: number
    }
  | {
      readonly type: 'target_defeated'
      readonly maximumTriggersPerAction: 1
    }
  | {
      readonly type: 'other_ally_health_below_after_damage'
      readonly healthRatio: number
      readonly maximumTriggersPerBattle: 1
    }
  | {
      readonly type: 'other_ally_forced_displacement'
      readonly internalCooldownSeconds: number
    }
  | {
      readonly type: 'healing_threshold_crossed'
      readonly healthRatio: number
      readonly internalCooldownSeconds: number
    }

export type PassiveAbilityReactionTarget =
  | 'source'
  | 'event_source'
  | 'event_target'

export type PassiveAbilityReactionAction =
  | {
      readonly type: 'damage'
      readonly attackMultiplier: number
    }
  | {
      readonly type: 'heal_max_health_ratio'
      readonly maxHealthRatio: number
    }
  | {
      readonly type: 'apply_status'
      readonly status: StatusDefinition
    }
  | {
      readonly type: 'grant_active_skill_progress'
      readonly ratio: number
      readonly minimumMovedTargets?: number
    }
  | {
      readonly type: 'apply_healing_ratio_shield'
      readonly healingRatio: number
      readonly maximumHealthRatio: number
      readonly durationSeconds: number
      readonly statusId: string
    }

export type PassiveAbilityReactionDefinition =
  PassiveAbilityEffectDefinitionBase & {
    readonly type: 'reaction'
    readonly trigger: PassiveAbilityReactionTrigger
    readonly target: PassiveAbilityReactionTarget
    readonly actions: readonly PassiveAbilityReactionAction[]
  }

export type PassiveAbilityEffectDefinition =
  | PassiveAbilityModifierDefinition
  | PassiveAbilityReactionDefinition

export interface PassiveAbilityUpgradeDefinition {
  readonly replaceEffects?:
    readonly PassiveAbilityEffectDefinition[]
  readonly addEffects?:
    readonly PassiveAbilityEffectDefinition[]
  readonly removeEffectIds?: readonly string[]
}

export interface PassiveAbilityDefinition {
  readonly id: string
  readonly displayName: string
  readonly iconId: string
  readonly baseEffects:
    readonly PassiveAbilityEffectDefinition[]
  readonly upgrades: {
    readonly level2: PassiveAbilityUpgradeDefinition
    readonly level3: PassiveAbilityUpgradeDefinition
    readonly level4: PassiveAbilityUpgradeDefinition
    readonly level5: PassiveAbilityUpgradeDefinition
  }
}

export interface ResolvedPassiveAbilityConfig {
  readonly id: string
  readonly displayName: string
  readonly iconId: string
  readonly level: number
  readonly effects: readonly PassiveAbilityEffectDefinition[]
}
