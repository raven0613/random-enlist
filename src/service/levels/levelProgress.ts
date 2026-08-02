import type {
  GeneratedStage,
  StageExpedition,
} from './levelTypes.ts'

function getCurrentNode(
  expedition: StageExpedition,
  stage: GeneratedStage,
) {
  if (expedition.currentNodeId === null) {
    throw new Error(
      `Expedition ${stage.id} has no selected current node`,
    )
  }

  const node = stage.nodes.find(
    ({ id }) => id === expedition.currentNodeId,
  )

  if (!node) {
    throw new Error(
      `Expedition ${stage.id} references unknown node ${expedition.currentNodeId}`,
    )
  }

  return node
}

export function createStageExpedition(
  stage: GeneratedStage,
): StageExpedition {
  return {
    stageId: stage.id,
    currentNodeId: stage.entryNodeId,
    availableNodeIds: [],
    completedNodeIds: [],
    abilityIds: [],
    pendingRewardOptionIds: [],
    pendingLootMoney: 0,
  }
}

export function completeExpeditionNode({
  expedition,
  stage,
}: {
  readonly expedition: StageExpedition
  readonly stage: GeneratedStage
}): StageExpedition {
  const node = getCurrentNode(expedition, stage)

  return {
    ...expedition,
    currentNodeId: null,
    availableNodeIds: node.nextNodeIds,
    completedNodeIds: [
      ...expedition.completedNodeIds,
      node.id,
    ],
    pendingRewardOptionIds: [],
  }
}

export function selectExpeditionNode({
  expedition,
  nodeId,
  stage,
}: {
  readonly expedition: StageExpedition
  readonly nodeId: string
  readonly stage: GeneratedStage
}): StageExpedition {
  if (!expedition.availableNodeIds.includes(nodeId)) {
    throw new Error(
      `Node ${nodeId} is not available in stage ${stage.id}`,
    )
  }

  if (!stage.nodes.some(({ id }) => id === nodeId)) {
    throw new Error(
      `Node ${nodeId} does not exist in stage ${stage.id}`,
    )
  }

  return {
    ...expedition,
    currentNodeId: nodeId,
    availableNodeIds: [],
  }
}
