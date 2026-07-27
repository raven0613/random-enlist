import type {
  CombatantState,
} from '../battle/combatTypes.ts'

interface SelectChainTargetsInput {
  readonly combatants: readonly CombatantState[]
  readonly excludedTargetIds: readonly string[]
  readonly maximumTargets: number
  readonly searchRadius: number
  readonly sourceTeamId: CombatantState['teamId']
  readonly startTargetId: string
}

export function selectChainTargets({
  combatants,
  excludedTargetIds,
  maximumTargets,
  searchRadius,
  sourceTeamId,
  startTargetId,
}: SelectChainTargetsInput): readonly CombatantState[] {
  const excludedIds = new Set(excludedTargetIds)
  const selected: CombatantState[] = []
  let current = combatants.find(
    ({ instanceId }) => instanceId === startTargetId,
  )

  while (current && selected.length < maximumTargets) {
    const center = current
    const next = combatants
      .filter(
        (candidate) =>
          candidate.isAlive
          && candidate.teamId !== sourceTeamId
          && !excludedIds.has(candidate.instanceId)
          && Math.abs(
            candidate.positionX - center.positionX,
          ) <= searchRadius,
      )
      .sort(
        (first, second) =>
          Math.abs(first.positionX - center.positionX)
          - Math.abs(second.positionX - center.positionX)
          || first.instanceId.localeCompare(second.instanceId),
      )[0]

    if (!next) {
      break
    }

    selected.push(next)
    excludedIds.add(next.instanceId)
    current = next
  }

  return selected
}
