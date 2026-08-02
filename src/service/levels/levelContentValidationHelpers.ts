import type {
  RouteTemplate,
  StageNodeEncounterConfig,
} from './levelTypes.ts'

export function collectDuplicateIds(
  label: string,
  ids: readonly string[],
): readonly string[] {
  const seen = new Set<string>()
  const duplicates = new Set<string>()

  for (const id of ids) {
    if (seen.has(id)) {
      duplicates.add(id)
    }
    seen.add(id)
  }

  return [...duplicates].map(
    (id) => `${label} contains duplicate id ${id}`,
  )
}

export function validateRoute(
  route: RouteTemplate,
): readonly string[] {
  const errors = [...collectDuplicateIds(
    `Route ${route.id}`,
    route.nodes.map(({ id }) => id),
  )]
  const nodesById = new Map(
    route.nodes.map((node) => [node.id, node]),
  )
  const entryNode = nodesById.get(route.entryNodeId)
  const bossNode = nodesById.get(route.bossNodeId)

  if (!entryNode) {
    errors.push(
      `Route ${route.id} has unknown entry node ${route.entryNodeId}`,
    )
  }
  if (!bossNode || bossNode.type !== 'boss') {
    errors.push(
      `Route ${route.id} has invalid boss node ${route.bossNodeId}`,
    )
  }
  if (bossNode && bossNode.nextNodeIds.length > 0) {
    errors.push(
      `Route ${route.id} boss node ${bossNode.id} must be terminal`,
    )
  }

  for (const node of route.nodes) {
    const isCombatNode = node.type === 'combat'
      || node.type === 'elite'
      || node.type === 'boss'
    const threatDepth = 'threatDepth' in node
      ? node.threatDepth
      : undefined

    if (
      isCombatNode
      && (
        threatDepth === undefined
        || !Number.isInteger(threatDepth)
        || threatDepth < 0
      )
    ) {
      errors.push(
        `Route ${route.id} node ${node.id} has invalid threat depth`,
      )
    }

    for (const nextNodeId of node.nextNodeIds) {
      if (!nodesById.has(nextNodeId)) {
        errors.push(
          `Route ${route.id} node ${node.id} references unknown next node ${nextNodeId}`,
        )
      }
    }
  }

  if (!entryNode || !bossNode) {
    return errors
  }

  const bossNodeId = bossNode.id
  const reachableNodeIds = new Set<string>()
  function visitReachable(nodeId: string): void {
    if (reachableNodeIds.has(nodeId)) {
      return
    }
    reachableNodeIds.add(nodeId)
    for (const nextNodeId of nodesById.get(nodeId)?.nextNodeIds ?? []) {
      visitReachable(nextNodeId)
    }
  }
  visitReachable(entryNode.id)

  for (const node of route.nodes) {
    if (!reachableNodeIds.has(node.id)) {
      errors.push(
        `Route ${route.id} contains unreachable node ${node.id}`,
      )
    }
  }

  const reachabilityMemo = new Map<string, boolean>()
  function canReachBoss(
    nodeId: string,
    visiting: ReadonlySet<string>,
  ): boolean {
    if (nodeId === bossNodeId) {
      return true
    }
    const memoized = reachabilityMemo.get(nodeId)
    if (memoized !== undefined) {
      return memoized
    }
    if (visiting.has(nodeId)) {
      return false
    }
    const node = nodesById.get(nodeId)
    const nextVisiting = new Set(visiting).add(nodeId)
    const reachesBoss = node !== undefined
      && node.nextNodeIds.length > 0
      && node.nextNodeIds.every(
        (nextNodeId) => canReachBoss(nextNodeId, nextVisiting),
      )
    reachabilityMemo.set(nodeId, reachesBoss)
    return reachesBoss
  }

  for (const node of route.nodes) {
    if (!canReachBoss(node.id, new Set())) {
      errors.push(
        `Route ${route.id} node ${node.id} does not terminate at its boss`,
      )
    }
  }

  return errors
}

export function validateNodeEncounters({
  encounterIds,
  nodeEncounters,
  ownerId,
  route,
}: {
  readonly encounterIds: ReadonlySet<string>
  readonly nodeEncounters: readonly StageNodeEncounterConfig[]
  readonly ownerId: string
  readonly route: RouteTemplate
}): readonly string[] {
  const errors = [...collectDuplicateIds(
    `Stage ${ownerId} node encounters`,
    nodeEncounters.map(({ nodeId }) => nodeId),
  )]
  const combatNodeIds = route.nodes.flatMap((node) =>
    node.type === 'combat'
    || node.type === 'elite'
    || node.type === 'boss'
      ? [node.id]
      : []
  )
  const boundNodeIds = new Set(
    nodeEncounters.map(({ nodeId }) => nodeId),
  )

  for (const nodeId of combatNodeIds) {
    if (!boundNodeIds.has(nodeId)) {
      errors.push(`Stage ${ownerId} has no encounter for node ${nodeId}`)
    }
  }
  for (const binding of nodeEncounters) {
    if (!combatNodeIds.includes(binding.nodeId)) {
      errors.push(
        `Stage ${ownerId} binds unknown combat node ${binding.nodeId}`,
      )
    }
    if (!encounterIds.has(binding.encounterTemplateId)) {
      errors.push(
        `Stage ${ownerId} references unknown encounter ${binding.encounterTemplateId}`,
      )
    }
  }

  return errors
}
