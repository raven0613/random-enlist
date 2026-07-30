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
} from '../service/economy/economyAudit.ts'
import type {
  EconomyAudit,
} from '../service/economy/economyAudit.ts'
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
  createRecruitmentStoreActions,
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
  readonly isRecruitmentOverlayOpen: boolean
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
    ...createRecruitmentStoreActions({
      characterGenerationConfig,
      characterIdFactory,
      get,
      randomSource,
      recruitmentConfig,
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
