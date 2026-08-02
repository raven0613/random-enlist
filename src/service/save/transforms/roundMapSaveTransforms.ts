import type {
  MonsterConfig,
} from '../../../configs/combat/monsters.ts'
import type {
  GeneratedCombatNode,
  GeneratedLevelNode,
  GeneratedStage,
  RoundLevelMap,
  StageExpedition,
} from '../../levels/levelTypes.ts'
import type {
  VersionedLevelContentConfig,
} from '../../levels/legacy/legacyLevelTypes.ts'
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
        && node.type !== 'boss'
      ) {
        return []
      }

      return [{
        nodeId: node.id,
        encounterTemplateId: node.encounterTemplateId,
        waves: node.encounter.waves.map((wave) => ({
          waveId: wave.id,
          slots: wave.enemies.map((enemy) => {
            const slotId = enemy.instanceId.split(':').at(-1)

            if (!slotId) {
              throw new Error(
                `Enemy ${enemy.instanceId} has no stable slot ID`,
              )
            }

            return {
              slotId,
              monsterId: enemy.monsterId,
            }
          }),
        })),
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
  content: VersionedLevelContentConfig,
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
    pendingLootMoney: expedition.pendingLootMoney,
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
    pendingLootMoney: expedition.pendingLootMoney,
  }
}
