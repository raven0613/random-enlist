import type {
  EncounterConfig,
} from '../../../configs/combat/encounterTypes.ts'
import type {
  GeneratedCombatNode,
  GeneratedLevelNode,
  GeneratedStage,
  RoundLevelMap,
  StageExpedition,
} from '../../levels/levelTypes.ts'
import type {
  SavedEncounter,
  SavedGeneratedLevelNode,
  SavedGeneratedStage,
  SavedRoundLevelMap,
  SavedStageExpedition,
} from '../saveTypes.ts'

function isCombatNode(
  node: GeneratedLevelNode,
): node is GeneratedCombatNode {
  return node.type === 'combat'
    || node.type === 'elite'
    || node.type === 'boss'
}

function createSavedEncounter(
  encounter: EncounterConfig,
): SavedEncounter {
  return {
    id: encounter.id,
    displayName: encounter.displayName,
    challengeTags: [...encounter.challengeTags],
    enemies: encounter.enemies.map((enemy) => {
      const scalar = enemy.statMultiplier ?? 1

      return {
        instanceId: enemy.instanceId,
        monsterId: enemy.monsterId,
        positionRatio: enemy.positionRatio,
        statMultipliers: {
          health: enemy.statMultipliers?.health ?? scalar,
          attack: enemy.statMultipliers?.attack ?? scalar,
          defense: enemy.statMultipliers?.defense ?? scalar,
        },
        activeSkillLevel: enemy.activeSkillLevel,
        activeSkillBranch: enemy.activeSkillBranch,
        passiveAbilities: enemy.passiveAbilities.map(
          (passiveAbility) => ({
            ...passiveAbility,
          }),
        ),
      }
    }),
  }
}

function createSavedNode(
  node: GeneratedLevelNode,
): SavedGeneratedLevelNode {
  if (!isCombatNode(node)) {
    return {
      ...node,
      nextNodeIds: [...node.nextNodeIds],
    }
  }

  return {
    ...node,
    nextNodeIds: [...node.nextNodeIds],
    encounter: createSavedEncounter(node.encounter),
    rewardOptionIds: [...node.rewardOptionIds],
  }
}

function createSavedStage(
  stage: GeneratedStage,
): SavedGeneratedStage {
  return {
    id: stage.id,
    blueprintId: stage.blueprintId,
    displayName: stage.displayName,
    description: stage.description,
    difficulty: stage.difficulty,
    warningLabel: stage.warningLabel,
    challengeTags: [...stage.challengeTags],
    rewardLabel: stage.rewardLabel,
    completionMoney: stage.completionMoney,
    entryNodeId: stage.entryNodeId,
    bossNodeId: stage.bossNodeId,
    nodes: stage.nodes.map(createSavedNode),
  }
}

export function createSavedRoundMap(
  roundMap: RoundLevelMap,
): SavedRoundLevelMap {
  return {
    rulesVersion: roundMap.rulesVersion,
    sideStages: roundMap.sideStages.map(createSavedStage),
    finalStage: createSavedStage(roundMap.finalStage),
  }
}

function hydrateEncounter(
  encounter: SavedEncounter,
): EncounterConfig {
  return {
    ...encounter,
    challengeTags: [...encounter.challengeTags],
    enemies: encounter.enemies.map((enemy) => ({
      ...enemy,
      statMultiplier: enemy.statMultipliers.health,
      statMultipliers: {
        ...enemy.statMultipliers,
      },
      passiveAbilities: enemy.passiveAbilities.map(
        (passiveAbility) => ({
          ...passiveAbility,
        }),
      ),
    })),
  }
}

function hydrateNode(
  node: SavedGeneratedLevelNode,
): GeneratedLevelNode {
  if (
    node.type !== 'combat'
    && node.type !== 'elite'
    && node.type !== 'boss'
  ) {
    return {
      ...node,
      nextNodeIds: [...node.nextNodeIds],
    }
  }

  return {
    ...node,
    nextNodeIds: [...node.nextNodeIds],
    encounter: hydrateEncounter(node.encounter),
    rewardOptionIds: [...node.rewardOptionIds],
  }
}

function hydrateStage(
  stage: SavedGeneratedStage,
): GeneratedStage {
  const nodes = stage.nodes.map(hydrateNode)
  const bossNode = nodes.find(
    (node) => node.id === stage.bossNodeId,
  )
  const bossDisplayName =
    bossNode && isCombatNode(bossNode)
      ? bossNode.encounter.displayName
      : '未知首領'

  return {
    ...stage,
    challengeTags: [...stage.challengeTags],
    bossDisplayName,
    nodes,
  }
}

export function hydrateRoundMap(
  roundMap: SavedRoundLevelMap,
): RoundLevelMap {
  const finalStage = hydrateStage(roundMap.finalStage)

  return {
    rulesVersion: roundMap.rulesVersion,
    finalMissionId: finalStage.blueprintId,
    sideStages: roundMap.sideStages.map(hydrateStage),
    finalStage,
  }
}

export function createSavedExpedition(
  expedition: StageExpedition | null,
): SavedStageExpedition | null {
  if (expedition === null) {
    return null
  }

  return {
    status: expedition.pendingRewardOptionIds.length > 0
      ? 'awaiting_reward'
      : 'exploring',
    stageId: expedition.stageId,
    currentNodeId: expedition.currentNodeId,
    completedNodeIds: [...expedition.completedNodeIds],
    abilityIds: [...expedition.abilityIds],
  }
}

export function hydrateExpedition(
  expedition: SavedStageExpedition | null,
  roundMap: RoundLevelMap,
): StageExpedition | null {
  if (expedition === null) {
    return null
  }

  const stage = [
    ...roundMap.sideStages,
    roundMap.finalStage,
  ].find(({ id }) => id === expedition.stageId)

  if (!stage) {
    return null
  }

  const currentNode = stage.nodes.find(
    ({ id }) => id === expedition.currentNodeId,
  )
  const latestCompletedNode = stage.nodes.find(
    ({ id }) =>
      id === expedition.completedNodeIds[
        expedition.completedNodeIds.length - 1
      ],
  )
  const pendingRewardOptionIds =
    expedition.status === 'awaiting_reward'
    && currentNode
    && isCombatNode(currentNode)
      ? [...currentNode.rewardOptionIds]
      : []
  const availableNodeIds =
    expedition.status === 'exploring'
    && expedition.currentNodeId === null
      ? [...(latestCompletedNode?.nextNodeIds ?? [])]
      : []

  return {
    stageId: expedition.stageId,
    currentNodeId: expedition.currentNodeId,
    availableNodeIds,
    completedNodeIds: [...expedition.completedNodeIds],
    abilityIds: [...expedition.abilityIds],
    pendingRewardOptionIds,
  }
}
