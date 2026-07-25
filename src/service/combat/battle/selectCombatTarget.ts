import {
  TARGET_LOCK_STRATEGIES,
  TARGET_PRIORITIES,
} from '../../../configs/combat/targeting.ts'
import type {
  TargetLockStrategy,
} from '../../../configs/combat/targeting.ts'
import {
  getDistanceBetweenCombatantEdges,
} from './combatMath.ts'
import type {
  CombatantState,
} from './combatTypes.ts'

function compareTargetCandidates(
  source: CombatantState,
  first: CombatantState,
  second: CombatantState,
): number {
  const firstDistance = getDistanceBetweenCombatantEdges(
    source,
    first,
  )
  const secondDistance = getDistanceBetweenCombatantEdges(
    source,
    second,
  )

  if (firstDistance !== secondDistance) {
    return firstDistance - secondDistance
  }

  return first.instanceId.localeCompare(second.instanceId)
}

export function selectCombatTarget(
  source: CombatantState,
  combatants: readonly CombatantState[],
  targetPriority: typeof TARGET_PRIORITIES.nearestEnemy,
  targetLockStrategy: TargetLockStrategy,
): CombatantState | null {
  if (targetPriority !== TARGET_PRIORITIES.nearestEnemy) {
    throw new Error(
      `Combatant ${source.instanceId} cannot use unsupported enemy target priority ${targetPriority}`,
    )
  }

  if (targetLockStrategy === TARGET_LOCK_STRATEGIES.untilDefeated) {
    const existingTarget = combatants.find(
      (candidate) =>
        candidate.instanceId === source.targetId
        && candidate.teamId !== source.teamId
        && candidate.isAlive,
    )

    if (existingTarget) {
      return existingTarget
    }
  }

  let selectedTarget: CombatantState | null = null

  for (const candidate of combatants) {
    if (
      candidate.teamId === source.teamId
      || !candidate.isAlive
    ) {
      continue
    }

    if (
      selectedTarget === null
      || compareTargetCandidates(
        source,
        candidate,
        selectedTarget,
      ) < 0
    ) {
      selectedTarget = candidate
    }
  }

  return selectedTarget
}
