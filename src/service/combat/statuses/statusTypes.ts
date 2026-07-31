import type {
  StatusDefinition,
  StatusPayload,
  StatusSourceDeathPolicy,
  StatusStackingPolicy,
  StatusStackingScope,
  StatusTag,
} from '../../../configs/combat/statuses.ts'
import type {
  ResolvedActiveSkillConfig,
} from '../../../configs/combat/activeSkills.ts'
import type {
  CombatDamageSource,
} from '../battle/combatTypes.ts'

export interface StatusSnapshot {
  readonly damageSource: CombatDamageSource
  readonly sourceAttackAttribute?: number
  readonly sourceAttackPower: number
  readonly sourceDefensePower: number
  readonly sourceHealingPower: number
  readonly skillContext: {
    readonly actionId: string
    readonly castId: string
    readonly resolvedSkill: ResolvedActiveSkillConfig
    readonly selectedTargetId: string
    readonly simulationTimeSeconds: number
  } | null
}

export interface StatusInstance {
  readonly id: string
  readonly statusId: string
  readonly sourceId: string
  readonly targetId: string
  readonly tags: readonly StatusTag[]
  readonly remainingSeconds: number
  readonly maximumRemainingSeconds?: number
  readonly stacks: number
  readonly maximumStacks: number
  readonly stackingGroup: string
  readonly stackingScope: StatusStackingScope
  readonly stackingPolicy: StatusStackingPolicy
  readonly sourceDeathPolicy: StatusSourceDeathPolicy
  readonly transferCount: number
  readonly targetDefeatHandled: boolean
  readonly naturalExpiration?: 'never'
  readonly removedByControl?: readonly ('stun' | 'sleep')[]
  readonly snapshot: StatusSnapshot
  readonly payload: StatusPayload
  readonly nextPeriodicTickSeconds: number | null
  readonly remainingShield: number | null
  readonly consumedByIds?: readonly string[]
}

export interface ApplyStatusInput {
  readonly definition: StatusDefinition
  readonly damageSource?: CombatDamageSource
  readonly instanceId: string
  readonly sourceAttackAttribute?: number
  readonly sourceAttackPower: number
  readonly sourceDefensePower?: number
  readonly sourceHealingPower?: number
  readonly sourceId: string
  readonly skillContext?: NonNullable<
    StatusSnapshot['skillContext']
  >
  readonly target: import('../battle/combatTypes.ts').CombatantState
}

export interface StatusLifecycleTrigger {
  readonly trigger:
    | 'periodic_tick'
    | 'status_expired'
    | 'target_defeated'
  readonly status: StatusInstance
  readonly relatedStatuses?: readonly StatusInstance[]
}

export interface ApplyStatusResult {
  readonly combatant:
    import('../battle/combatTypes.ts').CombatantState
  readonly status: StatusInstance
  readonly reachedMaximumStacks: boolean
}
