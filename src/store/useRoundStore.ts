import {
  create,
} from 'zustand'
import {
  CHARACTER_GENERATION_CONFIG,
} from '../configs/character/characterGenerationConfig.ts'
import type {
  CharacterGenerationConfig,
} from '../configs/character/characterGenerationConfig.ts'
import {
  RECRUITMENT_CONFIG,
} from '../configs/recruitment/recruitmentConfig.ts'
import type {
  RecruitmentConfig,
} from '../configs/recruitment/recruitmentConfig.ts'
import {
  FORMATION_CONFIG,
} from '../configs/combat/formationConfig.ts'
import type {
  FormationConfig,
} from '../configs/combat/formationConfig.ts'
import type {
  CharacterIdFactory,
  RandomSource,
  RosterCharacter,
} from '../service/character/characterTypes.ts'
import type {
  BattleOutcome,
} from '../service/combat/battle/combatTypes.ts'
import {
  advanceCharacterStatuses,
} from '../service/character/advanceCharacterStatuses.ts'
import {
  requiresActiveSkillBranch,
} from '../service/character/activeSkillBranch.ts'
import {
  calculateDuesIncome,
} from '../service/economy/calculateDuesIncome.ts'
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
  createEmptyFormation,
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
  ConfirmReplacementResult,
  OpenRecruitmentResult,
  RecruitmentPhase,
  SelectCandidateResult,
} from '../service/recruitment/recruitmentTypes.ts'

export interface RoundStoreDependencies {
  readonly characterGenerationConfig: CharacterGenerationConfig
  readonly formationConfig: FormationConfig
  readonly recruitmentConfig: RecruitmentConfig
  readonly randomSource: RandomSource
  readonly characterIdFactory: CharacterIdFactory
}

export type BattleSessionStatus =
  | 'preparing'
  | 'fighting'
  | 'finished'

export interface RoundStoreState extends FusionStoreActions {
  readonly roundSequence: number
  readonly money: number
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
  readonly fusionPhase: FusionPhase
  readonly advanceRoundTime: (elapsedSeconds: number) => void
  readonly openRecruitment: () => OpenRecruitmentResult
  readonly selectCandidate: (candidateId: string) => SelectCandidateResult
  readonly confirmReplacement: (
    replacedCharacterId: string,
  ) => ConfirmReplacementResult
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
  readonly beginBattle: () => void
  readonly finishBattle: (outcome: BattleOutcome) => void
  readonly returnToBattlePreparation: () => void
  readonly resetRound: () => void
}

export function createRoundStore({
  characterGenerationConfig,
  formationConfig,
  recruitmentConfig,
  randomSource,
  characterIdFactory,
}: RoundStoreDependencies) {
  function createInitialRoundData(roundSequence: number) {
    return {
      roundSequence,
      money: recruitmentConfig.initialMoney,
      roundElapsedSeconds: 0,
      rosterCapacity: recruitmentConfig.initialRosterCapacity,
      roster: [],
      purchasedRecruitmentBatchCount: 0,
      nextRecruitmentCost: calculateRecruitmentCost(
        recruitmentConfig,
        0,
      ),
      recruitmentPhase: {
        status: 'closed' as const,
      },
      currentFormation: createEmptyFormation({
        config: formationConfig,
        formationId: 'current-formation',
        formationName: formationConfig.defaultCurrentFormationName,
      }),
      formationTemplates: [],
      isFormationOverlayOpen: false,
      battleStatus: 'preparing' as const,
      battleOutcome: null,
      fusionPhase: {
        status: 'closed' as const,
      },
    }
  }

  return create<RoundStoreState>((set, get) => ({
    ...createInitialRoundData(0),
    ...createFusionStoreActions({
      characterGenerationConfig,
      fusionConfig: FUSION_CONFIG,
      get,
      randomSource,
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
    beginBattle: () => {
      const state = get()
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
        isFormationOverlayOpen: false,
      })
    },
    finishBattle: (outcome) => {
      if (get().battleStatus !== 'fighting') {
        return
      }

      set({
        battleStatus: 'finished',
        battleOutcome: outcome,
      })
    },
    returnToBattlePreparation: () => {
      set({
        battleStatus: 'preparing',
        battleOutcome: null,
      })
    },
    resetRound: () => {
      set(createInitialRoundData(get().roundSequence + 1))
    },
  }))
}

function createBrowserCharacterId(): string {
  return globalThis.crypto.randomUUID()
}

export const useRoundStore = createRoundStore({
  characterGenerationConfig: CHARACTER_GENERATION_CONFIG,
  formationConfig: FORMATION_CONFIG,
  recruitmentConfig: RECRUITMENT_CONFIG,
  randomSource: Math.random,
  characterIdFactory: createBrowserCharacterId,
})
