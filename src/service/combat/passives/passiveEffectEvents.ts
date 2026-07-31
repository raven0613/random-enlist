import type {
  CombatDamageResult,
} from '../battle/combatTypes.ts'

export interface PassiveDamageRecord {
  readonly damageResult: CombatDamageResult
  readonly targetHealthBeforeDamage: number
}

export type PassiveEffectEvent =
  | {
      readonly type: 'active_skill_completed'
      readonly actionId: string
      readonly sourceId: string
      readonly targetId: string
    }
  | {
      readonly type: 'damage_completed'
      readonly damageResult: CombatDamageResult
      readonly targetHealthBeforeDamage: number
      readonly groupId?: string
    }
  | {
      readonly type: 'damage_group_completed'
      readonly actionId: string
      readonly groupId: string
      readonly sourceId: string
      readonly damageRecords: readonly PassiveDamageRecord[]
    }
  | {
      readonly type: 'autonomous_movement'
      readonly actionId: string
      readonly sourceId: string
      readonly targetId: string
      readonly distance: number
    }
  | {
      readonly type: 'forced_displacement_completed'
      readonly actionId: string
      readonly sourceId: string
      readonly movedTargetIds: readonly string[]
      readonly simulationTimeSeconds: number
    }
  | {
      readonly type: 'healing_completed'
      readonly actionId: string
      readonly sourceId: string
      readonly targetId: string
      readonly targetHealthBeforeHealing: number
      readonly targetHealthAfterHealing: number
      readonly actualHealing: number
      readonly simulationTimeSeconds: number
    }

export function getPassiveEventActionId(
  event: PassiveEffectEvent,
): string {
  return event.type === 'damage_completed'
    ? event.damageResult.actionId
    : event.actionId
}

export function getPassiveEventGroupId(
  event: PassiveEffectEvent,
): string {
  if (event.type === 'damage_completed') {
    return event.groupId ?? event.damageResult.actionId
  }

  return event.type === 'damage_group_completed'
    ? event.groupId
    : event.actionId
}

export function getPassiveEventSourceId(
  event: PassiveEffectEvent,
): string {
  return event.type === 'damage_completed'
    ? event.damageResult.sourceId
    : event.sourceId
}

export function getPassiveEventTargetId(
  event: PassiveEffectEvent,
): string {
  if (event.type === 'damage_completed') {
    return event.damageResult.targetId
  }

  if (event.type === 'damage_group_completed') {
    return event.damageRecords[0]?.damageResult.targetId
      ?? event.sourceId
  }

  if (event.type === 'forced_displacement_completed') {
    return event.movedTargetIds[0] ?? event.sourceId
  }

  return event.targetId
}
