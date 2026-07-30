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

interface ExpeditionExitStoreSnapshot {
  readonly activeExpedition: StageExpedition | null
  readonly battleStatus: BattleSessionStatus
  readonly isFinalStageUnlocked: boolean
  readonly pendingExpeditionExitConfirmation:
    ExpeditionExitConfirmation | null
  readonly roundMap: RoundLevelMap
  readonly selectedStageId: string | null
}

function getStage(
  state: ExpeditionExitStoreSnapshot,
  stageId: string,
) {
  if (state.roundMap.finalStage.id === stageId) {
    return state.roundMap.finalStage
  }

  return state.roundMap.sideStages.find(
    ({ id }) => id === stageId,
  )
}

export interface ExpeditionExitStoreActions {
  readonly abandonActiveExpedition: () => void
  readonly confirmExpeditionExit: () => LevelActionResult
  readonly cancelExpeditionExit: () => void
}

export function createExpeditionExitStoreActions({
  get,
  set,
}: {
  readonly get: () => ExpeditionExitStoreSnapshot
  readonly set: (
    state: Partial<ExpeditionExitStoreSnapshot>,
  ) => void
}): ExpeditionExitStoreActions {
  return {
    abandonActiveExpedition: () => {
      const state = get()

      if (
        state.battleStatus !== 'preparing'
        || !state.activeExpedition
      ) {
        return
      }

      set({
        pendingExpeditionExitConfirmation: {
          kind: 'abandon',
        },
      })
    },
    confirmExpeditionExit: () => {
      const state = get()
      const confirmation =
        state.pendingExpeditionExitConfirmation

      if (!confirmation || !state.activeExpedition) {
        return {
          ok: false,
          reason: 'confirmation_unavailable',
        }
      }

      if (state.battleStatus !== 'preparing') {
        return {
          ok: false,
          reason: 'battle_unavailable',
        }
      }

      if (confirmation.kind === 'abandon') {
        set({
          activeExpedition: null,
          pendingExpeditionExitConfirmation: null,
        })

        return {
          ok: true,
        }
      }

      const destinationStage = getStage(
        state,
        confirmation.destinationStageId,
      )

      if (!destinationStage) {
        return {
          ok: false,
          reason: 'stage_not_found',
        }
      }

      if (
        destinationStage.id === state.roundMap.finalStage.id
        && !state.isFinalStageUnlocked
      ) {
        return {
          ok: false,
          reason: 'stage_locked',
        }
      }

      set({
        activeExpedition: createStageExpedition(destinationStage),
        selectedStageId: destinationStage.id,
        pendingExpeditionExitConfirmation: null,
      })

      return {
        ok: true,
      }
    },
    cancelExpeditionExit: () => {
      set({
        pendingExpeditionExitConfirmation: null,
      })
    },
  }
}
