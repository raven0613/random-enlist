import type {
  GeneratedStage,
  StageExpedition,
} from '../../service/levels/levelTypes.ts'
import {
  getStageNodeLayers,
} from './getStageNodeLayers.ts'

interface ExpeditionRouteProps {
  readonly expedition: StageExpedition | null
  readonly onSelectNode: (nodeId: string) => void
  readonly stage: GeneratedStage | null
}

export function ExpeditionRoute({
  expedition,
  onSelectNode,
  stage,
}: ExpeditionRouteProps) {
  if (!stage || !expedition) {
    return (
      <div className="battle-viewport__route">
        <span className="battle-viewport__node battle-viewport__node--current">
          公會
        </span>
        <i aria-hidden="true" />
        <span className="battle-viewport__node">選擇關卡</span>
      </div>
    )
  }

  const nodeLayers = getStageNodeLayers(stage)

  return (
    <div
      className="battle-viewport__route battle-viewport__route--expedition"
      aria-label={`${stage.displayName}遠征節點`}
    >
      {nodeLayers.map((layer, layerIndex) => (
        <div
          className="battle-viewport__route-segment"
          key={layer.map(({ id }) => id).join(':')}
        >
          <div className="battle-viewport__route-layer">
            {layer.map((node) => {
              const isCurrent =
                expedition.currentNodeId === node.id
              const isCompleted =
                expedition.completedNodeIds.includes(node.id)
              const isAvailable =
                expedition.availableNodeIds.includes(node.id)

              return (
                <button
                  key={node.id}
                  type="button"
                  className={[
                    'battle-viewport__node',
                    isCurrent
                      ? 'battle-viewport__node--current'
                      : '',
                    isCompleted
                      ? 'battle-viewport__node--completed'
                      : '',
                  ].filter(Boolean).join(' ')}
                  disabled={!isAvailable}
                  onClick={() => onSelectNode(node.id)}
                  aria-current={isCurrent ? 'step' : undefined}
                >
                  {node.displayName}
                </button>
              )
            })}
          </div>
          {layerIndex < nodeLayers.length - 1 ? (
            <i aria-hidden="true" />
          ) : null}
        </div>
      ))}
    </div>
  )
}
