import type {
  GeneratedLevelNode,
  GeneratedStage,
} from '../../service/levels/levelTypes.ts'

export function getStageNodeLayers(
  stage: GeneratedStage,
): readonly (readonly GeneratedLevelNode[])[] {
  const depthByNodeId = new Map<string, number>([
    [stage.entryNodeId, 0],
  ])

  for (
    let passIndex = 0;
    passIndex < stage.nodes.length;
    passIndex += 1
  ) {
    for (const node of stage.nodes) {
      const depth = depthByNodeId.get(node.id)

      if (depth === undefined) {
        continue
      }

      for (const nextNodeId of node.nextNodeIds) {
        depthByNodeId.set(
          nextNodeId,
          Math.max(
            depthByNodeId.get(nextNodeId) ?? 0,
            depth + 1,
          ),
        )
      }
    }
  }

  const maximumDepth = Math.max(...depthByNodeId.values())

  return Array.from(
    {
      length: maximumDepth + 1,
    },
    (_, depth) =>
      stage.nodes.filter(
        ({ id }) => depthByNodeId.get(id) === depth,
      ),
  )
}
