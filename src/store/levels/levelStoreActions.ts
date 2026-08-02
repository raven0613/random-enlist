import type {
  BattleConfig,
} from '../../configs/combat/battleConfig.ts'
import type {
  MonsterConfig,
} from '../../configs/combat/monsters.ts'
import type {
  ExpeditionBattleSettlement,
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
  selectExpeditionNode,
} from '../../service/levels/levelProgress.ts'
import {
  getExpeditionNodeLootMoney,
} from '../../service/levels/expeditionRewards.ts'
import {
  createBossVictorySettlement,
  createDefeatSettlement,
  createNodeVictorySettlement,
} from '../../service/levels/expeditionBattleSettlement.ts'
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
import {
  createExpeditionExitStoreActions,
} from './expeditionExitStoreActions.ts'
import {
  createStageSelectionStoreActions,
} from './stageSelectionStoreActions.ts'
import {
  getActiveLevelStage,
} from './levelStoreSelectors.ts'

type LevelActionFailureReason =
  | 'stage_not_found'
  | 'stage_locked'
  | 'battle_unavailable'
  | 'expedition_unavailable'
  | 'node_unavailable'
  | 'reward_unavailable'
  | 'formation_empty'
  | 'confirmation_unavailable'

export type ExpeditionExitConfirmation =
  | {
      readonly kind: 'abandon'
    }
  | {
      readonly kind: 'switch'
      readonly destinationStageId: string
    }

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
  readonly latestExpeditionSettlement:
    ExpeditionBattleSettlement | null
  readonly pendingExpeditionExitConfirmation:
    ExpeditionExitConfirmation | null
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
  readonly dismissExpeditionSettlement: () => void
  readonly chooseExpeditionAbility:
    (abilityId: string) => LevelActionResult
  readonly abandonActiveExpedition: () => void
  readonly confirmExpeditionExit: () => LevelActionResult
  readonly cancelExpeditionExit: () => void
}

interface CreateLevelStoreActionsOptions {
  readonly battleConfig: BattleConfig
  readonly content: LevelContentConfig
  readonly monsters: readonly MonsterConfig[]
  readonly get: () => LevelStoreSnapshot
  readonly set: (state: Partial<LevelStoreSnapshot>) => void
}

export function createLevelStoreActions({
  battleConfig,
  content,
  monsters,
  get,
  set,
}: CreateLevelStoreActionsOptions): LevelStoreActions {
  return {
    ...createExpeditionExitStoreActions({
      get,
      set: (state) => set(state),
    }),
    ...createStageSelectionStoreActions({
      get,
      set: (state) => set(state),
    }),
    selectActiveExpeditionNode: (nodeId) => {
      const state = get()
      const stage = getActiveLevelStage(state)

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
      const stage = getActiveLevelStage(state)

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
          expedition: {
            ...state.activeExpedition,
            pendingLootMoney:
              state.activeExpedition.pendingLootMoney
              + getExpeditionNodeLootMoney({
                difficulty: stage.difficulty,
                nodeType: node.type,
                rewards: content.expeditionRewards,
              }),
          },
          stage,
        }),
      })

      return {
        ok: true,
      }
    },
    startCurrentLevelBattle: () => {
      const state = get()
      const stage = getActiveLevelStage(state)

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
          latestExpeditionSettlement: null,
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
      const stage = getActiveLevelStage(state)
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
        const settlement = createDefeatSettlement({
          pendingLootMoney:
            state.activeExpedition.pendingLootMoney,
          rewards: content.expeditionRewards,
        })

        set({
          ...clearedBattleState,
          activeExpedition: null,
          economyAudit: addStageRewardIncome(
            state.economyAudit,
            settlement.returnedMoney,
          ),
          money: state.money + settlement.returnedMoney,
          latestExpeditionSettlement: settlement,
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
          state.completedStageIds.includes(stage.id)
            ? state.completedStageIds
            : [...state.completedStageIds, stage.id]
        const completedSideBossCount =
          state.roundMap.sideStages.filter(({ id }) =>
            completedStageIds.includes(id)
          ).length
        const completionMoney = isFirstCompletion
          ? stage.completionMoney
          : 0
        const bankedMoney =
          state.activeExpedition.pendingLootMoney
          + completionMoney

        set({
          ...clearedBattleState,
          activeExpedition: null,
          completedStageIds,
          economyAudit: addStageRewardIncome(
            state.economyAudit,
            bankedMoney,
          ),
          isFinalStageUnlocked:
            state.isFinalStageUnlocked
            || completedSideBossCount
              >= content.rules.finalStageUnlockBossCount,
          isFinalMissionCompleted:
            state.isFinalMissionCompleted || isFinalStage,
          money: state.money + bankedMoney,
          latestExpeditionSettlement:
            createBossVictorySettlement({
              pendingLootMoney:
                state.activeExpedition.pendingLootMoney,
              completionMoney,
            }),
        })

        return {
          ok: true,
        }
      }

      const nodeLootMoney = getExpeditionNodeLootMoney({
        difficulty: stage.difficulty,
        nodeType: node.type,
        rewards: content.expeditionRewards,
      })
      const pendingLootMoney =
        state.activeExpedition.pendingLootMoney + nodeLootMoney

      set({
        ...clearedBattleState,
        activeExpedition: {
          ...state.activeExpedition,
          pendingLootMoney,
          pendingRewardOptionIds: node.rewardOptionIds,
        },
        latestExpeditionSettlement:
          createNodeVictorySettlement({
            nodeLootMoney,
            pendingLootMoney,
          }),
      })

      return {
        ok: true,
      }
    },
    dismissExpeditionSettlement: () => {
      set({ latestExpeditionSettlement: null })
    },
    chooseExpeditionAbility: (abilityId) => {
      const state = get()
      const stage = getActiveLevelStage(state)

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
  }
}
