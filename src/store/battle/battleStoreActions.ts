import type {
  ChampionConfig,
} from '../../configs/champion/championConfig.ts'
import type {
  CharacterGenerationConfig,
} from '../../configs/character/characterGenerationConfig.ts'
import type {
  BattleConfig,
} from '../../configs/combat/battleConfig.ts'
import type {
  FormationConfig,
} from '../../configs/combat/formationConfig.ts'
import type {
  RosterCharacter,
} from '../../service/character/characterTypes.ts'
import {
  requiresActiveSkillBranch,
} from '../../service/character/activeSkillBranch.ts'
import type {
  BattleOutcome,
} from '../../service/combat/battle/combatTypes.ts'
import type {
  FormationData,
} from '../../service/combat/formation/formationTypes.ts'
import type {
  ExpeditionBattleSettlement,
} from '../../service/levels/levelTypes.ts'
import {
  createChampionBattleSetup,
  createChampionChallengerSnapshot,
  createChampionSnapshotFromVictory,
} from '../../service/champion/championBattle.ts'
import type {
  ChampionSnapshot,
  StartChampionChallengeResult,
} from '../../service/champion/championTypes.ts'
import type {
  BattleSessionStatus,
  RoundBattleSession,
} from '../../service/combat/battle/battleSessionTypes.ts'

export type {
  BattleSessionStatus,
} from '../../service/combat/battle/battleSessionTypes.ts'

interface BattleStoreSnapshot {
  readonly battleOutcome: BattleOutcome | null
  readonly battleSession: RoundBattleSession | null
  readonly battleStatus: BattleSessionStatus
  readonly champion: ChampionSnapshot
  readonly nextChampionCandidate: ChampionSnapshot | null
  readonly currentFormation: FormationData
  readonly isFormationOverlayOpen: boolean
  readonly isFinalMissionCompleted: boolean
  readonly latestExpeditionSettlement:
    ExpeditionBattleSettlement | null
  readonly roster: readonly RosterCharacter[]
  readonly roundSequence: number
}

export interface BattleStoreActions {
  readonly beginBattle: (session?: RoundBattleSession) => void
  readonly finishBattle: (outcome: BattleOutcome) => void
  readonly returnToBattlePreparation: () => void
  readonly startChampionChallenge:
    () => StartChampionChallengeResult
}

interface CreateBattleStoreActionsOptions {
  readonly battleConfig: BattleConfig
  readonly characterGenerationConfig: CharacterGenerationConfig
  readonly championConfig: ChampionConfig
  readonly formationConfig: FormationConfig
  readonly get: () => BattleStoreSnapshot
  readonly set: (
    state: Partial<
      Pick<
        BattleStoreSnapshot,
        | 'battleOutcome'
        | 'battleSession'
        | 'battleStatus'
        | 'isFormationOverlayOpen'
        | 'latestExpeditionSettlement'
        | 'nextChampionCandidate'
      >
    >,
  ) => void
}

export function createBattleStoreActions({
  battleConfig,
  characterGenerationConfig,
  championConfig,
  formationConfig,
  get,
  set,
}: CreateBattleStoreActionsOptions): BattleStoreActions {
  return {
    beginBattle: (session) => {
      const state = get()

      if (state.battleStatus !== 'preparing') {
        return
      }

      const rosterById = new Map(
        state.roster.map((character) => [
          character.id,
          character,
        ]),
      )
      const hasBranchlessAssignedCharacter =
        state.currentFormation.slots.some(({ characterId }) => {
          if (characterId === null) {
            return false
          }

          const character = rosterById.get(characterId)

          return character
            ? requiresActiveSkillBranch(
                character.activeSkillProgress,
              )
            : false
        })

      if (hasBranchlessAssignedCharacter) {
        return
      }

      set({
        battleStatus: 'fighting',
        battleOutcome: null,
        battleSession: session ?? null,
        isFormationOverlayOpen: false,
        latestExpeditionSettlement: null,
      })
    },
    startChampionChallenge: () => {
      const state = get()

      if (
        (
          !championConfig.temporaryMapAccessEnabled
          && !state.isFinalMissionCompleted
        )
        || state.battleStatus !== 'preparing'
      ) {
        return {
          ok: false,
          reason: 'battle_unavailable',
        }
      }

      const assignedMemberCount =
        state.currentFormation.slots.filter(
          ({ characterId }) => characterId !== null,
        ).length

      if (
        assignedMemberCount
        !== formationConfig.maxPlayerFormationSize
      ) {
        return {
          ok: false,
          reason: 'formation_incomplete',
        }
      }

      try {
        const challenger =
          createChampionChallengerSnapshot({
            fixedMovementSpeed:
              characterGenerationConfig.fixedMovementSpeed,
            formation: state.currentFormation,
            formationConfig,
            raritySystem:
              characterGenerationConfig.raritySystem,
            roster: state.roster,
            snapshotIdPrefix: championConfig.seedVersion,
            statConfigs: characterGenerationConfig.statConfigs,
          })
        const setup = createChampionBattleSetup({
          battleConfig,
          champion: state.champion,
          challenger,
        })

        set({
          battleStatus: 'fighting',
          battleOutcome: null,
          battleSession: {
            kind: 'champion',
            setup,
            challenger,
          },
          isFormationOverlayOpen: false,
          latestExpeditionSettlement: null,
        })

        return {
          ok: true,
        }
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : String(error)

        return {
          ok: false,
          reason: 'invalid_challenger',
          message,
        }
      }
    },
    finishBattle: (outcome) => {
      const state = get()

      if (state.battleStatus !== 'fighting') {
        return
      }

      set({
        battleStatus: 'finished',
        battleOutcome: outcome,
        nextChampionCandidate:
          outcome === 'player_victory'
          && state.battleSession?.kind === 'champion'
            ? createChampionSnapshotFromVictory({
                challenger: state.battleSession.challenger,
                createdRoundSequence: state.roundSequence,
                rulesVersion: championConfig.rulesVersion,
              })
            : state.nextChampionCandidate,
      })
    },
    returnToBattlePreparation: () => {
      set({
        battleStatus: 'preparing',
        battleOutcome: null,
        battleSession: null,
      })
    },
  }
}
