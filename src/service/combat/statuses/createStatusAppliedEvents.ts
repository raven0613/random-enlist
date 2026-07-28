import type {
  BattleEvent,
} from '../battle/combatTypes.ts'
import type {
  StatusInstance,
} from './statusTypes.ts'

export function createStatusAppliedEvents(
  status: StatusInstance,
): readonly BattleEvent[] {
  const statusAppliedEvent = {
    type: 'status_applied',
    sourceId: status.sourceId,
    targetId: status.targetId,
    statusId: status.statusId,
  } as const

  if (
    status.payload.type !== 'shield'
    || status.remainingShield === null
    || status.remainingShield <= 0
  ) {
    return [statusAppliedEvent]
  }

  return [
    statusAppliedEvent,
    {
      type: 'shield_applied',
      sourceId: status.sourceId,
      targetId: status.targetId,
      statusId: status.statusId,
      amount: status.remainingShield,
      effectSource: status.snapshot.damageSource,
    },
  ]
}
