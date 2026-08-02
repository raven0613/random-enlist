import type {
  RoundLevelMap,
  StageExpedition,
} from '../../service/levels/levelTypes.ts'

interface LevelMapSource {
  readonly roundMap: RoundLevelMap
}

interface ActiveExpeditionSource extends LevelMapSource {
  readonly activeExpedition: StageExpedition | null
}

export function getLevelStage(
  state: LevelMapSource,
  stageId: string,
) {
  if (state.roundMap.finalStage.id === stageId) {
    return state.roundMap.finalStage
  }

  return state.roundMap.sideStages.find(({ id }) => id === stageId)
}

export function getActiveLevelStage(
  state: ActiveExpeditionSource,
) {
  return state.activeExpedition
    ? getLevelStage(state, state.activeExpedition.stageId)
    : undefined
}
