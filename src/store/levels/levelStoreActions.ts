import type {
  BattleConfig,
} from '../../configs/combat/battleConfig.ts'
import type {
  MonsterConfig,
} from '../../configs/combat/monsters.ts'
import type {
  LevelContentConfig,
  LevelRulesConfig,
  RoundLevelMap,
  StageExpedition,
} from '../../service/levels/levelTypes.ts'
import type {
  RosterCharacter,
} from '../../service/character/characterTypes.ts'
import type {
  BattleOutcome,
} from '../../service/combat/battle/combatTypes.ts'
import {
  createBattleSetup,
} from '../../service/combat/battle/createBattleSetup.ts'
import type {
  FormationData,
} from '../../service/combat/formation/formationTypes.ts'
import {
  applyExpeditionAbilities,
} from '../../service/levels/applyExpeditionAbilities.ts'
import {
  completeExpeditionNode,
  createStageExpedition,
  selectExpeditionNode,
} from '../../service/levels/levelProgress.ts'
import type {
  BattleSessionStatus,
  RoundBattleSession,
} from '../../service/combat/battle/battleSessionTypes.ts'
import {
  addStageRewardIncome,
} from '../../service/economy/economyAudit.ts'
import type {
  EconomyAudit,
} from '../../service/economy/economyAudit.ts'

type LevelActionFailureReason =
  | 'stage_not_found'
  | 'stage_locked'
  | 'battle_unavailable'
  | 'expedition_unavailable'
  | 'node_unavailable'
  | 'reward_unavailable'
  | 'formation_empty'

export type LevelActionResult =
  | {
      readonly ok: true
    }
  | {
      readonly ok: false
      readonly reason: LevelActionFailureReason
      readonly message?: string
    }

export interface LevelStoreState {
  readonly levelRules: LevelRulesConfig
  readonly roundMap: RoundLevelMap
  readonly selectedStageId: string | null
  readonly activeExpedition: StageExpedition | null
  readonly completedStageIds: readonly string[]
  readonly isFinalStageUnlocked: boolean
  readonly isFinalMissionCompleted: boolean
}

interface LevelStoreSnapshot extends LevelStoreState {
  readonly battleStatus: BattleSessionStatus
  readonly battleOutcome: BattleOutcome | null
  readonly battleSession: RoundBattleSession | null
  readonly currentFormation: FormationData
  readonly isFormationOverlayOpen: boolean
  readonly economyAudit: EconomyAudit
  readonly money: number
  readonly roster: readonly RosterCharacter[]
}

export interface LevelStoreActions {
  readonly selectStage: (stageId: string) => LevelActionResult
  readonly startSelectedStage: () => LevelActionResult
  readonly selectActiveExpeditionNode:
    (nodeId: string) => LevelActionResult
  readonly resolveCurrentNonCombatNode: () => LevelActionResult
  readonly startCurrentLevelBattle: () => LevelActionResult
  readonly settleCurrentLevelBattle: () => LevelActionResult
  readonly chooseExpeditionAbility:
    (abilityId: string) => LevelActionResult
  readonly abandonActiveExpedition: () => void
}

interface CreateLevelStoreActionsOptions {
  readonly battleConfig: BattleConfig
  readonly content: LevelContentConfig
  readonly monsters: readonly MonsterConfig[]
  readonly get: () => LevelStoreSnapshot
  readonly set: (state: Partial<LevelStoreSnapshot>) => void
}

function getStage(
  state: LevelStoreState,
  stageId: string,
) {
  if (state.roundMap.finalStage.id === stageId) {
    return state.roundMap.finalStage
  }

  return state.roundMap.sideStages.find(
    ({ id }) => id === stageId,
  )
}

function getActiveStage(state: LevelStoreState) {
  if (!state.activeExpedition) {
    return undefined
  }

  return getStage(state, state.activeExpedition.stageId)
}

export function createLevelStoreActions({
  battleConfig,
  content,
  monsters,
  get,
  set,
}: CreateLevelStoreActionsOptions): LevelStoreActions {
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

      set({
        activeExpedition: createStageExpedition(stage),
      })

      return {
        ok: true,
      }
    },
    selectActiveExpeditionNode: (nodeId) => {
      const state = get()
      const stage = getActiveStage(state)

      if (!stage || !state.activeExpedition) {
        return {
          ok: false,
          reason: 'expedition_unavailable',
        }
      }

      try {
        set({
          activeExpedition: selectExpeditionNode({
            expedition: state.activeExpedition,
            nodeId,
            stage,
          }),
        })

        return {
          ok: true,
        }
      } catch (error: unknown) {
        return {
          ok: false,
          reason: 'node_unavailable',
          message:
            error instanceof Error ? error.message : String(error),
        }
      }
    },
    resolveCurrentNonCombatNode: () => {
      const state = get()
      const stage = getActiveStage(state)

      if (!stage || !state.activeExpedition) {
        return {
          ok: false,
          reason: 'expedition_unavailable',
        }
      }

      const node = stage.nodes.find(
        ({ id }) => id === state.activeExpedition?.currentNodeId,
      )

      if (
        !node
        || (node.type !== 'event' && node.type !== 'treasure')
      ) {
        return {
          ok: false,
          reason: 'node_unavailable',
        }
      }

      set({
        activeExpedition: completeExpeditionNode({
          expedition: state.activeExpedition,
          stage,
        }),
      })

      return {
        ok: true,
      }
    },
    startCurrentLevelBattle: () => {
      const state = get()
      const stage = getActiveStage(state)

      if (
        !stage
        || !state.activeExpedition
        || state.battleStatus !== 'preparing'
      ) {
        return {
          ok: false,
          reason: 'battle_unavailable',
        }
      }

      const node = stage.nodes.find(
        ({ id }) => id === state.activeExpedition?.currentNodeId,
      )

      if (
        !node
        || (node.type !== 'combat'
          && node.type !== 'elite'
          && node.type !== 'boss')
      ) {
        return {
          ok: false,
          reason: 'node_unavailable',
        }
      }

      try {
        const setup = applyExpeditionAbilities({
          abilities: content.expeditionAbilities,
          abilityIds: state.activeExpedition.abilityIds,
          setup: createBattleSetup({
            battleConfig,
            encounter: node.encounter,
            formation: state.currentFormation,
            monsters,
            roster: state.roster,
          }),
        })

        if (setup.teams.player.length === 0) {
          return {
            ok: false,
            reason: 'formation_empty',
          }
        }

        set({
          battleStatus: 'fighting',
          battleOutcome: null,
          battleSession: {
            kind: 'encounter',
            setup,
            stageId: stage.id,
            nodeId: node.id,
          },
          isFormationOverlayOpen: false,
        })

        return {
          ok: true,
        }
      } catch (error: unknown) {
        return {
          ok: false,
          reason: 'battle_unavailable',
          message:
            error instanceof Error ? error.message : String(error),
        }
      }
    },
    settleCurrentLevelBattle: () => {
      const state = get()
      const stage = getActiveStage(state)
      const session = state.battleSession

      if (
        !stage
        || !state.activeExpedition
        || state.battleStatus !== 'finished'
        || session?.kind !== 'encounter'
        || session.stageId !== stage.id
        || session.nodeId !== state.activeExpedition.currentNodeId
        || state.battleOutcome === null
      ) {
        return {
          ok: false,
          reason: 'battle_unavailable',
        }
      }

      const node = stage.nodes.find(
        ({ id }) => id === session.nodeId,
      )

      if (
        !node
        || (node.type !== 'combat'
          && node.type !== 'elite'
          && node.type !== 'boss')
      ) {
        return {
          ok: false,
          reason: 'node_unavailable',
        }
      }

      const clearedBattleState = {
        battleStatus: 'preparing' as const,
        battleOutcome: null,
        battleSession: null,
      }

      if (state.battleOutcome === 'player_defeat') {
        set({
          ...clearedBattleState,
          activeExpedition: null,
        })

        return {
          ok: true,
        }
      }

      if (node.type === 'boss') {
        const isFinalStage =
          stage.id === state.roundMap.finalStage.id
        const isFirstCompletion =
          isFinalStage
            ? !state.isFinalMissionCompleted
            : !state.completedStageIds.includes(stage.id)
        const completedStageIds =
          isFinalStage
          || state.completedStageIds.includes(stage.id)
            ? state.completedStageIds
            : [...state.completedStageIds, stage.id]
        const completedSideBossCount =
          state.roundMap.sideStages.filter(({ id }) =>
            completedStageIds.includes(id)
          ).length

        set({
          ...clearedBattleState,
          activeExpedition: null,
          completedStageIds,
          economyAudit: isFirstCompletion
            ? addStageRewardIncome(
                state.economyAudit,
                stage.completionMoney,
              )
            : state.economyAudit,
          isFinalStageUnlocked:
            state.isFinalStageUnlocked
            || completedSideBossCount
              >= content.rules.finalStageUnlockBossCount,
          isFinalMissionCompleted:
            state.isFinalMissionCompleted || isFinalStage,
          money:
            state.money
            + (isFirstCompletion ? stage.completionMoney : 0),
        })

        return {
          ok: true,
        }
      }

      set({
        ...clearedBattleState,
        activeExpedition: {
          ...state.activeExpedition,
          pendingRewardOptionIds: node.rewardOptionIds,
        },
      })

      return {
        ok: true,
      }
    },
    chooseExpeditionAbility: (abilityId) => {
      const state = get()
      const stage = getActiveStage(state)

      if (!stage || !state.activeExpedition) {
        return {
          ok: false,
          reason: 'expedition_unavailable',
        }
      }

      if (
        !state.activeExpedition.pendingRewardOptionIds.includes(
          abilityId,
        )
      ) {
        return {
          ok: false,
          reason: 'reward_unavailable',
        }
      }

      set({
        activeExpedition: completeExpeditionNode({
          expedition: {
            ...state.activeExpedition,
            abilityIds: [
              ...state.activeExpedition.abilityIds,
              abilityId,
            ],
          },
          stage,
        }),
      })

      return {
        ok: true,
      }
    },
    abandonActiveExpedition: () => {
      if (get().battleStatus !== 'preparing') {
        return
      }

      set({
        activeExpedition: null,
      })
    },
  }
}
