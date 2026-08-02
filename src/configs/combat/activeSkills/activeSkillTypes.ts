import type {
  TargetLockStrategy,
  TargetPriority,
} from '../targeting.ts'
import type {
  StatusDefinition,
} from '../statuses.ts'

export type ActiveSkillBranch = 'A' | 'B' | 'C'
export type ActiveSkillControlAccumulation =
  | 'continue'
  | 'reset_and_pause'
export type ActiveSkillEffectTrigger =
  | 'cast_complete'
  | 'projectile_hit'
  | 'after_hit'
  | 'after_damage'
  | 'target_defeated'
  | 'source_hit_by_basic'
  | 'status_reaches_max_stacks'
  | 'status_expired'
  | 'periodic_tick'
  | 'after_skill_damage'

export type ActiveSkillEffectTarget =
  | {
      readonly type: 'source'
    }
  | {
      readonly type: 'selected_target'
    }
  | {
      readonly type: 'hit_targets'
    }
  | {
      readonly type: 'nearby_enemies' | 'nearby_allies'
      readonly center: 'source' | 'selected_target' | 'impact'
      readonly radius: number
      readonly distanceMeasurement: 'centers' | 'edges'
    }
  | {
      readonly type: 'all_allies'
    }
  | {
      readonly type: 'lowest_health_ally'
      readonly excludeSource: boolean
      readonly fallbackToSource: boolean
    }
  | {
      readonly type: 'source_and_lowest_other_ally'
    }
  | {
      readonly type: 'nearby_allies_by_health'
      readonly center: 'selected_target'
      readonly radius: number
      readonly distanceMeasurement: 'centers' | 'edges'
      readonly excludeSelectedTarget: boolean
      readonly skip: number
      readonly count: number
    }
  | {
      readonly type: 'enemies_between_source_and_selected_target'
    }
  | {
      readonly type: 'chain_enemies'
      readonly maximumTargets: number
      readonly searchRadius: number
    }
  | {
      readonly type: 'last_hit_target'
    }
  | {
      readonly type: 'closest_hit_target_to_impact'
    }
  | {
      readonly type: 'nearest_enemy_to_hit_target'
      readonly maximumDistance: number
    }

export type ActiveSkillEffectCondition =
  | {
      readonly type:
        | 'target_health_ratio_below'
        | 'target_initial_health_ratio_below'
      readonly ratio: number
    }
  | {
      readonly type: 'target_missing_health_ratio_at_least'
      readonly ratio: number
    }
  | {
      readonly type: 'hit_count_at_least'
      readonly count: number
    }
  | {
      readonly type: 'hit_count_below'
      readonly count: number
    }
  | {
      readonly type:
        | 'target_status_category_count_at_least'
        | 'target_initial_status_category_count_at_least'
      readonly count: number
    }
  | {
      readonly type: 'actual_health_damage_greater_than'
      readonly amount: number
    }
  | {
      readonly type:
        | 'target_status_exists'
        | 'target_status_missing'
      readonly statusId: string
    }
  | {
      readonly type: 'target_status_stacks_at_least'
      readonly statusId: string
      readonly stacks: number
      readonly source: 'any' | 'effect_source'
    }
  | {
      readonly type: 'target_initial_status_stacks_at_least'
      readonly statusId: string
      readonly stacks: number
      readonly source: 'any' | 'effect_source'
    }
  | {
      readonly type:
        | 'source_status_exists'
        | 'source_status_missing'
        | 'source_initial_status_exists'
      readonly statusId: string
    }
  | {
      readonly type:
        | 'source_status_stacks_at_least'
        | 'source_snapshot_status_stacks_at_least'
      readonly statusId: string
      readonly stacks: number
    }
  | {
      readonly type: 'all' | 'any'
      readonly conditions: readonly ActiveSkillEffectCondition[]
    }

export interface ActiveSkillTargetingDefinition {
  readonly castRangeRatio: number
  readonly priority: TargetPriority
  readonly lockStrategy: TargetLockStrategy
  readonly maximumTargetHealthRatio?: number
  readonly areaTargetRadius?: number
}

export type ActiveSkillDeliveryDefinition =
  | {
      readonly type: 'instant'
    }
  | ({
      readonly type: 'projectile'
      readonly speed: number
      readonly collisionWidth: number
      readonly maximumDistance: number
      readonly maximumLifetimeSeconds: number
    } & (
      | {
          readonly interception:
            | 'first_valid_unit'
            | 'ignore_intervening_units'
        }
      | {
          readonly interception: 'pierce_valid_units'
          readonly maximumHits: number | null
        }
    ))

interface ActiveSkillEffectDefinitionBase {
  readonly effectId: string
  readonly trigger: ActiveSkillEffectTrigger
  readonly triggerStatusId?: string
  readonly condition?: ActiveSkillEffectCondition
  readonly target: ActiveSkillEffectTarget
  readonly projectileStage?: string
}

export type ActiveSkillEffectDefinition =
  | ActiveSkillEffectDefinitionBase & {
      readonly type: 'damage'
      readonly damageMultiplier: number
      readonly scalings?: readonly (
        | {
            readonly type: 'target_missing_health'
            readonly additionalMultiplierAtZeroHealth: number
            readonly maximumAdditionalMultiplier: number
          }
        | {
            readonly type: 'target_status_stacks'
            readonly statusId: string
            readonly multiplierPerStack: number
            readonly source: 'any' | 'effect_source'
          }
        | {
            readonly type: 'hit_count'
            readonly multiplierPerHit: number
            readonly maximumHits: number
          }
        | {
            readonly type: 'target_order'
            readonly multipliers: readonly number[]
          }
        | {
            readonly type: 'missing_hit_count'
            readonly expectedHits: number
            readonly multiplierPerMissing: number
          }
        | {
            readonly type: 'source_snapshot_status_threshold'
            readonly statusId: string
            readonly minimumStacks: number
            readonly multiplier: number
          }
        | {
            readonly type: 'distance_to_impact'
            readonly radius: number
            readonly multiplier: number
          }
        | {
            readonly type: 'target_status_categories'
            readonly multiplierPerCategory: number
            readonly maximumCategories: number
          }
      )[]
      readonly triggersOnHitAbilities?: boolean
    }
  | ActiveSkillEffectDefinitionBase & {
      readonly type: 'heal_max_health_ratio'
      readonly maxHealthRatio: number
    }
  | ActiveSkillEffectDefinitionBase & {
      readonly type: 'apply_status'
      readonly status: StatusDefinition
      readonly applicationsPerTarget?: {
        readonly type: 'hit_count'
        readonly maximum: number
      }
    }
  | ActiveSkillEffectDefinitionBase & {
      readonly type: 'forced_displacement'
      readonly direction: 'away_from_source' | 'toward_source'
      readonly distance: number
      readonly origin?: 'source' | 'impact'
      readonly collisionDamage?: {
        readonly damageMultiplier: number
        readonly maximumCollisions: 1
      }
    }
  | ActiveSkillEffectDefinitionBase & {
      readonly type: 'heal'
      readonly amountMultiplier: number
      readonly targetHealthBonus?: {
        readonly belowRatio: number
        readonly multiplier: number
      }
    }
  | ActiveSkillEffectDefinitionBase & {
      readonly type: 'heal_from_damage'
      readonly actualHealthDamageRatio: number
      readonly maximumSourceAttackMultiplier: number
    }
  | ActiveSkillEffectDefinitionBase & {
      readonly type: 'refund_active_skill_cooldown'
      readonly refund:
        | {
            readonly type: 'seconds'
            readonly seconds: number
          }
        | {
            readonly type: 'cooldown_ratio'
            readonly ratio: number
          }
    }
  | ActiveSkillEffectDefinitionBase & {
      readonly type: 'move_source_to_target'
    }
  | ActiveSkillEffectDefinitionBase & {
      readonly type: 'remove_status'
      readonly statusId: string
    }
  | ActiveSkillEffectDefinitionBase & {
      readonly type: 'launch_projectile'
      readonly spawnedProjectileStage: string
      readonly targetPolicy:
        'effect_target_or_nearest_enemy'
    }
  | ActiveSkillEffectDefinitionBase & {
      readonly type: 'create_damage_area'
      readonly radius: number
      readonly durationSeconds: number
      readonly intervalSeconds: number
      readonly damageMultiplierPerTick: number
    }
  | ActiveSkillEffectDefinitionBase & {
      readonly type: 'consume_statuses_for_damage'
      readonly statusId: string
      readonly source: 'effect_source'
      readonly damageMultiplierPerSnapshotStack: number
      readonly defeatedTargetMultiplier?: number
    }
  | ActiveSkillEffectDefinitionBase & {
      readonly type: 'transfer_statuses'
      readonly statusId: string
      readonly source: 'effect_source'
      readonly maximumStacksToTransfer: number
      readonly maximumTargetStacks: number
      readonly durationSeconds: number
      readonly maximumTransfers: number
    }
  | ActiveSkillEffectDefinitionBase & {
      readonly type: 'extend_status_durations'
      readonly seconds: number
      readonly maximumStatuses: number
      readonly minimumStatusCategories: number
    }

export type ActiveSkillConditionalCast =
  | {
      readonly castSeconds: number
      readonly condition: {
        readonly type: 'target_health_ratio_below'
        readonly ratio: number
      }
    }
  | {
      readonly castSeconds: number
      readonly condition: {
        readonly type: 'available_chain_targets_below'
        readonly count: number
        readonly maximumTargets: number
        readonly searchRadius: number
      }
    }
  | {
      readonly castSeconds: number
      readonly condition: {
        readonly type: 'source_status_stacks_at_least'
        readonly statusId: string
        readonly stacks: number
      }
    }

export interface ActiveSkillBaseDefinition {
  readonly cooldownSeconds: number
  readonly castSeconds: number
  readonly targeting: ActiveSkillTargetingDefinition
  readonly controlAccumulation: Readonly<
    Record<'stun' | 'sleep', ActiveSkillControlAccumulation>
  >
  readonly delivery: ActiveSkillDeliveryDefinition
  readonly effects: readonly ActiveSkillEffectDefinition[]
  readonly conditionalCast?: ActiveSkillConditionalCast
  readonly cooldownStatusModifier?: {
    readonly statusId: string
    readonly secondsPerStack: number
  }
}

export interface ActiveSkillUpgradeDefinition {
  readonly cooldownSeconds?: number
  readonly castSeconds?: number
  readonly targeting?: ActiveSkillTargetingDefinition
  readonly controlAccumulation?: ActiveSkillBaseDefinition[
    'controlAccumulation'
  ]
  readonly delivery?: ActiveSkillDeliveryDefinition
  readonly replaceEffects?: readonly ActiveSkillEffectDefinition[]
  readonly addEffects?: readonly ActiveSkillEffectDefinition[]
  readonly removeEffectIds?: readonly string[]
  readonly conditionalCast?: ActiveSkillBaseDefinition[
    'conditionalCast'
  ] | null
  readonly cooldownStatusModifier?: ActiveSkillBaseDefinition[
    'cooldownStatusModifier'
  ] | null
}

export interface ActiveSkillFixedUpgrades {
  readonly level2: ActiveSkillUpgradeDefinition
  readonly level3: ActiveSkillUpgradeDefinition
  readonly level4: ActiveSkillUpgradeDefinition
}

export interface ActiveSkillBranchDefinition {
  readonly presentation: {
    readonly displayName: string
    readonly level5Description: string
    readonly level6Description: string
    readonly level7Description: string
    readonly level8Description: string
    readonly finalDescription: string
  }
  readonly level5: ActiveSkillUpgradeDefinition
  readonly level6: ActiveSkillUpgradeDefinition
  readonly level7: ActiveSkillUpgradeDefinition
  readonly level8: ActiveSkillUpgradeDefinition
}

export interface ActiveSkillDefinition {
  readonly id: string
  readonly displayName: string
  readonly iconId: string
  readonly base: ActiveSkillBaseDefinition
  readonly fixedUpgrades: ActiveSkillFixedUpgrades
  readonly branches: Readonly<
    Record<ActiveSkillBranch, ActiveSkillBranchDefinition>
  >
}

export interface ResolvedActiveSkillConfig
  extends ActiveSkillBaseDefinition {
  readonly id: string
  readonly displayName: string
  readonly iconId: string
  readonly level: number
  readonly branch: ActiveSkillBranch | null
}
