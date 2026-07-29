import {
  create,
} from 'zustand'
import { LEVEL_CONTENT } from '../configs/levels/levelContent.ts'
import type {
  LevelContentConfig,
} from '../service/levels/levelTypes.ts'
import { MONSTERS } from '../configs/combat/monsters.ts'
import type {
  MonsterConfig,
} from '../configs/combat/monsters.ts'
import type {
  CharacterGenerationConfig,
} from '../configs/character/characterGenerationConfig.ts'
import type {
  RecruitmentConfig,
} from '../configs/recruitment/recruitmentConfig.ts'
import type {
  BattleConfig,
} from '../configs/combat/battleConfig.ts'
import { BATTLE_CONFIG } from '../configs/combat/battleConfig.ts'
import type {
  FormationConfig,
} from '../configs/combat/formationConfig.ts'
import { CHAMPION_CONFIG } from '../configs/champion/championConfig.ts'
import type {
  ChampionConfig,
} from '../configs/champion/championConfig.ts'
import type {
  CharacterIdFactory,
  RandomSource,
  RosterCharacter,
} from '../service/character/characterTypes.ts'
import type {
  BattleOutcome,
} from '../service/combat/battle/combatTypes.ts'
import {
  createDefaultChampionSnapshot,
} from '../service/champion/championBattle.ts'
import type {
  ChampionSnapshot,
} from '../service/champion/championTypes.ts'
import {
  advanceCharacterStatuses,
} from '../service/character/advanceCharacterStatuses.ts'
import {
  calculateDuesIncome,
} from '../service/economy/calculateDuesIncome.ts'
import {
  addDuesIncome,
  addRecruitmentSpending,
} from '../service/economy/economyAudit.ts'
import type {
  EconomyAudit,
} from '../service/economy/economyAudit.ts'
import {
  calculateRecruitmentCost,
} from '../service/recruitment/calculateRecruitmentCost.ts'
import {
  generateRecruitmentBatch,
} from '../service/recruitment/generateRecruitmentBatch.ts'
import {
  resolveReplacement,
  resolveRecruitment,
} from '../service/recruitment/resolveRecruitment.ts'
import {
  renameFormation,
  saveFormationTemplate as createSavedFormationTemplates,
  validateFormationCollection,
} from '../service/combat/formation/formationOperations.ts'
import type {
  FormationData,
  FormationValidationResult,
  RenameFormationTemplateResult,
  SaveFormationTemplateResult,
} from '../service/combat/formation/formationTypes.ts'
import {
  FUSION_CONFIG,
} from '../configs/fusion/fusionConfig.ts'
import type {
  FusionPhase,
} from '../service/fusion/fusionTypes.ts'
import {
  createFusionStoreActions,
} from './fusion/fusionStoreActions.ts'
import type {
  FusionStoreActions,
} from './fusion/fusionStoreActions.ts'
import type {
  RecruitmentPhase,
} from '../service/recruitment/recruitmentTypes.ts'
import type {
  BattleSessionStatus,
  RoundBattleSession,
} from '../service/combat/battle/battleSessionTypes.ts'
import {
  createBattleStoreActions,
} from './battle/battleStoreActions.ts'
import type {
  BattleStoreActions,
} from './battle/battleStoreActions.ts'
import {
  createCurrentFormationPositionStoreActions,
} from './formation/currentFormationPositionStoreActions.ts'
import type {
  CurrentFormationPositionStoreActions,
} from './formation/currentFormationPositionStoreActions.ts'
import {
  createLevelStoreActions,
} from './levels/levelStoreActions.ts'
import type {
  LevelStoreActions,
  LevelStoreState,
} from './levels/levelStoreActions.ts'
import {
  createInitialRoundState,
} from './createInitialRoundState.ts'
import {
  createReturnToCandidateSelectionAction,
  type RecruitmentStoreActions,
} from './recruitment/recruitmentStoreActions.ts'

export interface RoundStoreDependencies {
  readonly battleConfig?: BattleConfig
  readonly characterGenerationConfig: CharacterGenerationConfig
  readonly championConfig?: ChampionConfig
  readonly formationConfig: FormationConfig
  readonly levelContent?: LevelContentConfig
  readonly monsters?: readonly MonsterConfig[]
  readonly recruitmentConfig: RecruitmentConfig
  readonly randomSource: RandomSource
  readonly characterIdFactory: CharacterIdFactory
}

export interface RoundStoreState
  extends
    FusionStoreActions,
    BattleStoreActions,
    CurrentFormationPositionStoreActions,
    LevelStoreActions,
    LevelStoreState,
    RecruitmentStoreActions {
  readonly roundSequence: number
  readonly money: number
  readonly economyAudit: EconomyAudit
  readonly roundElapsedSeconds: number
  readonly rosterCapacity: number
  readonly roster: readonly RosterCharacter[]
  readonly purchasedRecruitmentBatchCount: number
  readonly nextRecruitmentCost: number
  readonly recruitmentPhase: RecruitmentPhase
  readonly currentFormation: FormationData
  readonly formationTemplates: readonly FormationData[]
  readonly isFormationOverlayOpen: boolean
  readonly battleStatus: BattleSessionStatus
  readonly battleOutcome: BattleOutcome | null
  readonly battleSession: RoundBattleSession | null
  readonly champion: ChampionSnapshot
  readonly nextChampionCandidate: ChampionSnapshot | null
  readonly fusionPhase: FusionPhase
  readonly advanceRoundTime: (elapsedSeconds: number) => void
  readonly openFormationOverlay: () => void
  readonly closeFormationOverlay: () => void
  readonly commitCurrentFormation: (
    currentFormation: FormationData,
  ) => FormationValidationResult
  readonly saveCurrentFormationAsTemplate: (
    currentFormation: FormationData,
    overwriteTemplateId?: string,
  ) => SaveFormationTemplateResult
  readonly renameFormationTemplate: (
    templateId: string,
    name: string,
  ) => RenameFormationTemplateResult
  readonly resetRound: () => void
}

export function createRoundStore({
  battleConfig = BATTLE_CONFIG,
  characterGenerationConfig,
  championConfig = CHAMPION_CONFIG,
  formationConfig,
  levelContent = LEVEL_CONTENT,
  monsters = MONSTERS,
  recruitmentConfig,
  randomSource,
  characterIdFactory,
}: RoundStoreDependencies) {
  function createInitialRoundData(roundSequence: number) {
    return createInitialRoundState({
      formationConfig,
      levelContent,
      monsters,
      randomSource,
      recruitmentConfig,
      roundSequence,
    })
  }

  const initialChampion = createDefaultChampionSnapshot(championConfig)

  return create<RoundStoreState>((set, get) => ({
    ...createInitialRoundData(0),
    champion: initialChampion,
    ...createFusionStoreActions({
      characterGenerationConfig,
      fusionConfig: FUSION_CONFIG,
      get,
      randomSource,
      set: (state) => set(state),
    }),
    ...createBattleStoreActions({
      battleConfig,
      characterGenerationConfig,
      championConfig,
      formationConfig,
      get,
      set: (state) => set(state),
    }),
    ...createCurrentFormationPositionStoreActions({
      config: formationConfig,
      get,
      set: (state) => set(state),
    }),
    ...createLevelStoreActions({
      battleConfig,
      content: levelContent,
      monsters,
      get,
      set: (state) => set(state),
    }),
    advanceRoundTime: (elapsedSeconds) => {
      const state = get()
      const moneyEarned = calculateDuesIncome(
        state.roster,
        elapsedSeconds,
        characterGenerationConfig.professions,
      )
      const roundElapsedSeconds =
        state.roundElapsedSeconds + elapsedSeconds

      set({
        money: state.money + moneyEarned,
        economyAudit: addDuesIncome(
          state.economyAudit,
          moneyEarned,
        ),
        roundElapsedSeconds,
        roster: advanceCharacterStatuses(
          state.roster,
          roundElapsedSeconds,
          recruitmentConfig.idleBeforeWorkSeconds,
        ),
      })
    },
    openRecruitment: () => {
      const state = get()

      if (state.recruitmentPhase.status !== 'closed') {
        return {
          ok: false,
          reason: 'batch_pending',
        }
      }

      if (state.money < state.nextRecruitmentCost) {
        return {
          ok: false,
          reason: 'insufficient_funds',
        }
      }

      const recruitmentBatch = generateRecruitmentBatch({
        characterGenerationConfig,
        recruitmentConfig,
        randomSource,
        characterIdFactory,
      })
      const purchasedRecruitmentBatchCount =
        state.purchasedRecruitmentBatchCount + 1

      set({
        money: state.money - state.nextRecruitmentCost,
        economyAudit: addRecruitmentSpending(
          state.economyAudit,
          state.nextRecruitmentCost,
        ),
        purchasedRecruitmentBatchCount,
        nextRecruitmentCost: calculateRecruitmentCost(
          recruitmentConfig,
          purchasedRecruitmentBatchCount,
        ),
        recruitmentPhase: {
          status: 'choosing_candidate',
          batch: recruitmentBatch,
        },
      })

      return {
        ok: true,
      }
    },
    selectCandidate: (candidateId) => {
      const state = get()

      if (state.recruitmentPhase.status !== 'choosing_candidate') {
        return {
          ok: false,
          reason: 'no_batch',
        }
      }

      const recruitmentResult = resolveRecruitment({
        batch: state.recruitmentPhase.batch,
        candidateId,
        recruitedAtRoundSeconds: state.roundElapsedSeconds,
        roster: state.roster,
        rosterCapacity: state.rosterCapacity,
      })

      if (!recruitmentResult.ok) {
        if (recruitmentResult.reason === 'roster_full') {
          set({
            recruitmentPhase: {
              status: 'choosing_replacement',
              batch: state.recruitmentPhase.batch,
              selectedCandidateId: candidateId,
            },
          })

          return {
            ok: true,
          }
        }

        return recruitmentResult
      }

      set({
        roster: recruitmentResult.roster,
        recruitmentPhase: {
          status: 'closed',
        },
      })

      return {
        ok: true,
      }
    },
    confirmReplacement: (replacedCharacterId) => {
      const state = get()

      if (state.recruitmentPhase.status !== 'choosing_replacement') {
        return {
          ok: false,
          reason: 'no_replacement_pending',
        }
      }

      const replacementResult = resolveReplacement({
        batch: state.recruitmentPhase.batch,
        candidateId: state.recruitmentPhase.selectedCandidateId,
        replacedCharacterId,
        recruitedAtRoundSeconds: state.roundElapsedSeconds,
        roster: state.roster,
      })

      if (!replacementResult.ok) {
        return replacementResult
      }

      set({
        roster: replacementResult.roster,
        recruitmentPhase: {
          status: 'closed',
        },
      })

      return {
        ok: true,
      }
    },
    returnToCandidateSelection: createReturnToCandidateSelectionAction(
      () => get().recruitmentPhase,
      (recruitmentPhase) => set({ recruitmentPhase }),
    ),
    openFormationOverlay: () => {
      if (get().battleStatus !== 'preparing') {
        return
      }

      set({
        isFormationOverlayOpen: true,
      })
    },
    closeFormationOverlay: () => {
      set({
        isFormationOverlayOpen: false,
      })
    },
    commitCurrentFormation: (currentFormation) => {
      const state = get()
      const validationResult = validateFormationCollection({
        config: formationConfig,
        currentFormation,
        templates: state.formationTemplates,
      })

      if (!validationResult.ok) {
        return validationResult
      }

      set({
        currentFormation: renameFormation(
          currentFormation,
          currentFormation.name,
        ),
        isFormationOverlayOpen: false,
      })

      return {
        ok: true,
      }
    },
    saveCurrentFormationAsTemplate: (
      currentFormation,
      overwriteTemplateId,
    ) => {
      const state = get()
      const validationResult = validateFormationCollection({
        config: formationConfig,
        currentFormation,
        templates: state.formationTemplates,
      })

      if (!validationResult.ok) {
        return validationResult
      }

      const saveResult = createSavedFormationTemplates({
        config: formationConfig,
        currentFormation,
        overwriteTemplateId,
        templates: state.formationTemplates,
      })

      if (!saveResult.ok) {
        return saveResult
      }

      set({
        formationTemplates: saveResult.templates,
      })

      return saveResult
    },
    renameFormationTemplate: (templateId, name) => {
      const state = get()
      const templateExists = state.formationTemplates.some(
        ({ id }) => id === templateId,
      )

      if (!templateExists) {
        return {
          ok: false,
          reason: 'template_not_found',
        }
      }

      set({
        formationTemplates: state.formationTemplates.map((template) =>
          template.id === templateId
            ? renameFormation(template, name)
            : template,
        ),
      })

      return {
        ok: true,
      }
    },
    resetRound: () => {
      const state = get()

      set({
        ...createInitialRoundData(state.roundSequence + 1),
        champion: state.nextChampionCandidate
          ? {
              ...state.nextChampionCandidate,
              roundsDefended: 0,
            }
          : {
              ...state.champion,
              roundsDefended: state.champion.roundsDefended + 1,
            },
        nextChampionCandidate: null,
      })
    },
  }))
}
