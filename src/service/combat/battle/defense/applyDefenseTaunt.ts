import {
  getDistanceBetweenCombatantEdges,
} from '../combatMath.ts'
import type {
  BattleEvent,
  CombatantState,
} from '../combatTypes.ts'

interface ApplyDefenseTauntInput {
  readonly combatants: readonly CombatantState[]
  readonly sourceId: string
  readonly maximumDistance: number
  readonly slotCapacity: number
}

export function applyDefenseTaunt({
  combatants,
  sourceId,
  maximumDistance,
  slotCapacity,
}: ApplyDefenseTauntInput): {
  readonly combatants: readonly CombatantState[]
  readonly events: readonly BattleEvent[]
} {
  const source = combatants.find(
    ({ instanceId }) => instanceId === sourceId,
  )

  if (!source?.isAlive || slotCapacity <= 0) {
    return { combatants, events: [] }
  }

  const occupiedSlots = combatants.filter(
    (combatant) =>
      combatant.isAlive && combatant.tauntSourceId === sourceId,
  ).length
  const availableSlots = Math.max(0, slotCapacity - occupiedSlots)
  const selectedIds = new Set(
    combatants
      .filter(
        (candidate) =>
          candidate.isAlive
          && candidate.teamId !== source.teamId
          && candidate.defenseProfile !== null
          && !candidate.defenseProfile.tauntImmune
          && candidate.tauntSourceId === null
          && candidate.naturalInterceptorId !== sourceId
          && getDistanceBetweenCombatantEdges(source, candidate)
            <= maximumDistance,
      )
      .sort(
        (first, second) =>
          first.positionX - first.unitWidth / 2
          - (second.positionX - second.unitWidth / 2)
          || getDistanceBetweenCombatantEdges(source, first)
            - getDistanceBetweenCombatantEdges(source, second)
          || first.instanceId.localeCompare(second.instanceId),
      )
      .slice(0, availableSlots)
      .map(({ instanceId }) => instanceId),
  )
  const events: BattleEvent[] = [...selectedIds].map((enemyId) => ({
    type: 'taunt_relationship_started',
    enemyId,
    sourceId,
  }))

  return {
    combatants: combatants.map((combatant) =>
      selectedIds.has(combatant.instanceId)
        ? {
            ...combatant,
            naturalInterceptorId: null,
            tauntSourceId: sourceId,
            targetId: sourceId,
            currentAction:
              combatant.currentAction?.type === 'outpost_attack'
                ? null
                : combatant.currentAction,
          }
        : combatant
    ),
    events,
  }
}
