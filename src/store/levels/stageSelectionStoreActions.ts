import type {
  BattleSessionStatus,
} from '../../service/combat/battle/battleSessionTypes.ts'
import type {
  RoundLevelMap,
  StageExpedition,
} from '../../service/levels/levelTypes.ts'
import {
  createStageExpedition,
} from '../../service/levels/levelProgress.ts'
import type {
  ExpeditionExitConfirmation,
  LevelActionResult,
} from './levelStoreActions.ts'

interface StageSelectionStoreSnapshot {
  readonly activeExpedition: StageExpedition | null
  readonly battleStatus: BattleSessionStatus
  readonly isFinalStageUnlocked: boolean
  readonly pendingExpeditionExitConfirmation:
    ExpeditionExitConfirmation | null
  readonly roundMap: RoundLevelMap
  readonly selectedStageId: string | null
}

function getStage(
  state: StageSelectionStoreSnapshot,
  stageId: string,
) {
  if (state.roundMap.finalStage.id === stageId) {
    return state.roundMap.finalStage
  }

  return state.roundMap.sideStages.find(
    ({ id }) => id === stageId,
  )
}

export interface StageSelectionStoreActions {
  readonly selectStage: (stageId: string) => LevelActionResult
  readonly startSelectedStage: () => LevelActionResult
}

export function createStageSelectionStoreActions({
  get,
  set,
}: {
  readonly get: () => StageSelectionStoreSnapshot
  readonly set: (
    state: Partial<StageSelectionStoreSnapshot>,
  ) => void
}): StageSelectionStoreActions {
  return {
    selectStage: (stageId) => {
      const state = get()
      const stage = getStage(state, stageId)

      if (!stage) {
        return {
          ok: false,
          reason: 'stage_not_found',
        }
      }

      set({
        selectedStageId: stage.id,
      })

      return {
        ok: true,
      }
    },
    startSelectedStage: () => {
      const state = get()

      if (state.battleStatus !== 'preparing') {
        return {
          ok: false,
          reason: 'battle_unavailable',
        }
      }

      if (!state.selectedStageId) {
        return {
          ok: false,
          reason: 'stage_not_found',
        }
      }

      const stage = getStage(state, state.selectedStageId)

      if (!stage) {
        return {
          ok: false,
          reason: 'stage_not_found',
        }
      }

      if (
        stage.id === state.roundMap.finalStage.id
        && !state.isFinalStageUnlocked
      ) {
        return {
          ok: false,
          reason: 'stage_locked',
        }
      }

      if (state.activeExpedition) {
        set({
          pendingExpeditionExitConfirmation: {
            kind: 'switch',
            destinationStageId: stage.id,
          },
        })
      } else {
        set({
          activeExpedition: createStageExpedition(stage),
          pendingExpeditionExitConfirmation: null,
        })
      }

      return {
        ok: true,
      }
    },
  }
}
