import type {
  MonsterConfig,
} from '../../configs/combat/monsters.ts'
import type {
  LevelContentConfig,
  LevelContentValidationResult,
  RouteTemplate,
} from './levelTypes.ts'

interface ValidateLevelContentOptions {
  readonly content: LevelContentConfig
  readonly monsters: readonly MonsterConfig[]
}

function collectDuplicateIds(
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

function validateRoute(
  route: RouteTemplate,
): readonly string[] {
  const errors = [
    ...collectDuplicateIds(
      `Route ${route.id}`,
      route.nodes.map(({ id }) => id),
    ),
  ]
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
    const isCombatNode =
      node.type === 'combat'
      || node.type === 'elite'
      || node.type === 'boss'
    const threatDepth =
      'threatDepth' in node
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

  if (entryNode && bossNode) {
    const bossNodeId = bossNode.id
    const reachableNodeIds = new Set<string>()

    function visitReachable(nodeId: string): void {
      if (reachableNodeIds.has(nodeId)) {
        return
      }

      reachableNodeIds.add(nodeId)
      const node = nodesById.get(nodeId)

      for (const nextNodeId of node?.nextNodeIds ?? []) {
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
      const reachesBoss =
        node !== undefined
        && node.nextNodeIds.length > 0
        && node.nextNodeIds.every(
          (nextNodeId) =>
            canReachBoss(nextNodeId, nextVisiting),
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
  }

  return errors
}

export function validateLevelContent({
  content,
  monsters,
}: ValidateLevelContentOptions): LevelContentValidationResult {
  const errors: string[] = []
  const monsterIds = new Set(monsters.map(({ id }) => id))
  const routeIds = new Set(
    content.routeTemplates.map(({ id }) => id),
  )
  const encounterIds = new Set(
    content.encounterTemplates.map(({ id }) => id),
  )

  errors.push(
    ...collectDuplicateIds(
      'Monster config',
      monsters.map(({ id }) => id),
    ),
    ...collectDuplicateIds(
      'Route config',
      content.routeTemplates.map(({ id }) => id),
    ),
    ...collectDuplicateIds(
      'Encounter config',
      content.encounterTemplates.map(({ id }) => id),
    ),
    ...collectDuplicateIds(
      'Stage config',
      content.stageBlueprints.map(({ id }) => id),
    ),
    ...collectDuplicateIds(
      'Expedition ability config',
      content.expeditionAbilities.map(({ id }) => id),
    ),
  )

  const quotaTotal = content.rules.difficultyOrder.reduce(
    (total, difficulty) =>
      total + content.rules.sideStageQuota[difficulty],
    0,
  )

  if (quotaTotal !== content.rules.sideStageCount) {
    errors.push(
      `Side-stage quota ${quotaTotal} does not match configured count ${content.rules.sideStageCount}`,
    )
  }

  if (
    content.expeditionAbilities.length
    < content.rules.rewardChoiceCount
  ) {
    errors.push(
      'Expedition ability pool is smaller than reward choice count',
    )
  }

  if (
    content.rules.browserSelectionStorageKey.length === 0
    || !Number.isInteger(
      content.rules.browserSelectionMaximumAttempts,
    )
    || content.rules.browserSelectionMaximumAttempts < 1
  ) {
    errors.push('Browser stage-selection retry config is invalid')
  }

  for (const difficulty of Object.values(
    content.difficultyModels,
  )) {
    const multiplierCollections: readonly {
      readonly label: string
      readonly multipliers:
        typeof difficulty.baseStatMultipliers
      readonly minimumExclusive?: number
      readonly minimumInclusive?: number
    }[] = [
      {
        label: 'base stat multiplier',
        multipliers: difficulty.baseStatMultipliers,
        minimumExclusive: 0,
      },
      {
        label: 'depth stat multiplier',
        multipliers: difficulty.depthStatMultipliers,
        minimumInclusive: 0,
      },
      {
        label: 'elite stat bonus',
        multipliers: difficulty.eliteStatBonuses,
        minimumInclusive: 0,
      },
      {
        label: 'boss stat multiplier',
        multipliers: difficulty.bossStatMultipliers,
        minimumExclusive: 0,
      },
      {
        label: 'boss guard stat multiplier',
        multipliers: difficulty.bossGuardStatMultipliers,
        minimumExclusive: 0,
      },
    ] as const

    for (const {
      label,
      minimumExclusive,
      minimumInclusive,
      multipliers,
    } of multiplierCollections) {
      for (const value of Object.values(multipliers)) {
        if (
          !Number.isFinite(value)
          || (
            minimumExclusive !== undefined
            && value <= minimumExclusive
          )
          || (
            minimumInclusive !== undefined
            && value < minimumInclusive
          )
        ) {
          errors.push(
            `Difficulty ${difficulty.id} has invalid ${label}`,
          )
          break
        }
      }
    }

    for (const skillLevel of [
      difficulty.ordinarySkillLevel,
      difficulty.eliteSkillLevel,
      difficulty.bossSkillLevel,
    ]) {
      if (!Number.isInteger(skillLevel) || skillLevel < 1) {
        errors.push(
          `Difficulty ${difficulty.id} has invalid skill level ${skillLevel}`,
        )
      }
    }
  }

  for (const difficulty of content.rules.difficultyOrder) {
    const candidateCount = content.stageBlueprints.filter(
      (blueprint) => blueprint.difficulty === difficulty,
    ).length
    const requiredCount =
      content.rules.sideStageQuota[difficulty]

    if (candidateCount <= requiredCount) {
      errors.push(
        `Difficulty ${difficulty} needs more than ${requiredCount} stage candidates`,
      )
    }
  }

  for (const route of content.routeTemplates) {
    errors.push(...validateRoute(route))
  }

  for (const encounter of content.encounterTemplates) {
    if (encounter.challengeTags.length === 0) {
      errors.push(`Encounter ${encounter.id} has no challenge tag`)
    }

    if (encounter.slots.length === 0) {
      errors.push(`Encounter ${encounter.id} has no enemy slots`)
    }

    for (const slot of encounter.slots) {
      if (
        !Number.isFinite(slot.positionRatio)
        || slot.positionRatio < 0
        || slot.positionRatio > 1
      ) {
        errors.push(
          `Encounter ${encounter.id} has invalid position ratio ${slot.positionRatio}`,
        )
      }

      if (slot.monsterIds.length === 0) {
        errors.push(`Encounter ${encounter.id} has an empty slot`)
      }

      for (const monsterId of slot.monsterIds) {
        if (!monsterIds.has(monsterId)) {
          errors.push(
            `Encounter ${encounter.id} references unknown monster ${monsterId}`,
          )
        }
      }
    }
  }

  for (const monster of monsters) {
    if (monster.challengeRoles.length === 0) {
      errors.push(`Monster ${monster.id} has no challenge role`)
    }

    for (const challengeRole of monster.challengeRoles) {
      if (
        content.challengeSolutions[challengeRole].length < 2
      ) {
        errors.push(
          `Challenge role ${challengeRole} needs at least two solution approaches`,
        )
      }
    }
  }

  for (const blueprint of content.stageBlueprints) {
    if (blueprint.challengeTags.length === 0) {
      errors.push(`Stage ${blueprint.id} has no challenge tag`)
    }

    if (
      !Number.isFinite(blueprint.completionMoney)
      || blueprint.completionMoney < 0
    ) {
      errors.push(
        `Stage ${blueprint.id} has invalid completion money`,
      )
    }

    for (const routeId of blueprint.routeTemplateIds) {
      if (!routeIds.has(routeId)) {
        errors.push(
          `Stage ${blueprint.id} references unknown route ${routeId}`,
        )
      }
    }

    for (const encounterId of blueprint.encounterTemplateIds) {
      if (!encounterIds.has(encounterId)) {
        errors.push(
          `Stage ${blueprint.id} references unknown encounter ${encounterId}`,
        )
      }
    }

    if (!monsterIds.has(blueprint.bossMonsterId)) {
      errors.push(
        `Stage ${blueprint.id} references unknown boss ${blueprint.bossMonsterId}`,
      )
    }

    for (const monsterId of blueprint.bossGuardMonsterIds) {
      if (!monsterIds.has(monsterId)) {
        errors.push(
          `Stage ${blueprint.id} references unknown boss guard ${monsterId}`,
        )
      }
    }
  }

  if (!routeIds.has(content.finalMission.routeTemplateId)) {
    errors.push(
      `Final mission references unknown route ${content.finalMission.routeTemplateId}`,
    )
  }

  if (!monsterIds.has(content.finalMission.bossMonsterId)) {
    errors.push(
      `Final mission references unknown boss ${content.finalMission.bossMonsterId}`,
    )
  }

  if (content.finalMission.challengeTags.length === 0) {
    errors.push('Final mission has no challenge tag')
  }

  for (const encounterId of content.finalMission.encounterTemplateIds) {
    if (!encounterIds.has(encounterId)) {
      errors.push(
        `Final mission references unknown encounter ${encounterId}`,
      )
    }
  }

  for (const monsterId of content.finalMission.bossGuardMonsterIds) {
    if (!monsterIds.has(monsterId)) {
      errors.push(
        `Final mission references unknown boss guard ${monsterId}`,
      )
    }
  }

  return errors.length === 0
    ? {
        ok: true,
      }
    : {
        ok: false,
        errors,
      }
}
