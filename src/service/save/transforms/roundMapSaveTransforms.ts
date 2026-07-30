import type {
  MonsterConfig,
} from '../../../configs/combat/monsters.ts'
import type {
  GeneratedCombatNode,
  GeneratedLevelNode,
  GeneratedStage,
  LevelContentConfig,
  RoundLevelMap,
  StageExpedition,
} from '../../levels/levelTypes.ts'
import {
  resolveRoundLevelMap,
} from '../../levels/resolveRoundLevelMap.ts'
import type {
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

function createSavedStage(
  stage: GeneratedStage,
): SavedGeneratedStage {
  return {
    blueprintId: stage.blueprintId,
    routeTemplateId: stage.routeTemplateId,
    encounters: stage.nodes.flatMap((node) => {
      if (
        node.type !== 'combat'
        && node.type !== 'elite'
      ) {
        return []
      }

      if (node.encounterTemplateId === null) {
        throw new Error(
          `Stage ${stage.id} node ${node.id} `
          + 'is missing its encounter template ID',
        )
      }

      return [{
        nodeId: node.id,
        encounterTemplateId: node.encounterTemplateId,
        monsterIds: node.encounter.enemies.map(
          ({ monsterId }) => monsterId,
        ),
        rewardOptionIds: [...node.rewardOptionIds],
      }]
    }),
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

export function hydrateRoundMap(
  roundMap: SavedRoundLevelMap,
  content: LevelContentConfig,
  monsters: readonly MonsterConfig[],
): RoundLevelMap {
  return resolveRoundLevelMap({
    content,
    monsters,
    record: roundMap,
  })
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
