export type StatusTag =
  | 'buff'
  | 'control'
  | 'damage_over_time'
  | 'debuff'

export type StatusStackingScope =
  | 'global'
  | 'per_source'
  | 'per_source_target'

export type StatusStackingPolicy =
  | 'independent'
  | 'refresh_by_source'
  | 'stack_by_source'
  | 'independent_stack_refresh_by_source'
  | 'highest'
  | 'replace'

export type StatusSourceDeathPolicy = 'persist' | 'remove'

export type StatusAttribute =
  | 'attack'
  | 'defense'
  | 'attacks_per_second'
  | 'movement_speed'
  | 'damage_dealt'
  | 'damage_taken'
  | 'basic_attack_damage_dealt'
  | 'basic_attack_damage_taken'

export type StatusModifierOperation =
  | 'additive'
  | 'multiplicative'
  | 'highest'

export type StatusPayload =
  | {
      readonly type: 'control'
      readonly controlType: 'stun' | 'sleep'
    }
  | {
      readonly type: 'attribute_modifier'
      readonly attribute: StatusAttribute
      readonly layer: string
      readonly operation: StatusModifierOperation
      readonly ratio: number
    }
  | {
      readonly type: 'periodic_damage'
      readonly intervalSeconds: number
      readonly damageMultiplierPerTick: number
    }
  | {
      readonly type: 'periodic_heal'
      readonly intervalSeconds: number
      readonly healingMultiplierPerTick: number
    }
  | {
      readonly type: 'shield'
      readonly amountMultiplier: number
      readonly scalingAttribute: 'attack' | 'defense'
      readonly lethalProtectionId?: string
    }
  | {
      readonly type: 'marker'
    }

export interface StatusDefinition {
  readonly statusId: string
  readonly tags: readonly StatusTag[]
  readonly durationSeconds: number
  readonly maximumStacks: number
  readonly stackingGroup: string
  readonly stackingScope: StatusStackingScope
  readonly stackingPolicy: StatusStackingPolicy
  readonly sourceDeathPolicy: StatusSourceDeathPolicy
  readonly naturalExpiration?: 'never'
  readonly removedByControl?: readonly ('stun' | 'sleep')[]
  readonly payload: StatusPayload
}
