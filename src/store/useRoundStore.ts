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
import type {
  CharacterIdFactory,
  RandomSource,
  RosterCharacter,
} from '../service/character/characterTypes.ts'
import {
  advanceCharacterStatuses,
} from '../service/character/advanceCharacterStatuses.ts'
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
import type {
  ConfirmReplacementResult,
  OpenRecruitmentResult,
  RecruitmentPhase,
  SelectCandidateResult,
} from '../service/recruitment/recruitmentTypes.ts'

export interface RoundStoreDependencies {
  readonly characterGenerationConfig: CharacterGenerationConfig
  readonly recruitmentConfig: RecruitmentConfig
  readonly randomSource: RandomSource
  readonly characterIdFactory: CharacterIdFactory
}

export interface RoundStoreState {
  readonly money: number
  readonly roundElapsedSeconds: number
  readonly rosterCapacity: number
  readonly roster: readonly RosterCharacter[]
  readonly purchasedRecruitmentBatchCount: number
  readonly nextRecruitmentCost: number
  readonly recruitmentPhase: RecruitmentPhase
  readonly advanceRoundTime: (elapsedSeconds: number) => void
  readonly openRecruitment: () => OpenRecruitmentResult
  readonly selectCandidate: (candidateId: string) => SelectCandidateResult
  readonly confirmReplacement: (
    replacedCharacterId: string,
  ) => ConfirmReplacementResult
}

export function createRoundStore({
  characterGenerationConfig,
  recruitmentConfig,
  randomSource,
  characterIdFactory,
}: RoundStoreDependencies) {
  return create<RoundStoreState>((set, get) => ({
    money: recruitmentConfig.initialMoney,
    roundElapsedSeconds: 0,
    rosterCapacity: recruitmentConfig.initialRosterCapacity,
    roster: [],
    purchasedRecruitmentBatchCount: 0,
    nextRecruitmentCost: calculateRecruitmentCost(recruitmentConfig, 0),
    recruitmentPhase: {
      status: 'closed',
    },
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
  }))
}

function createBrowserCharacterId(): string {
  return globalThis.crypto.randomUUID()
}

export const useRoundStore = createRoundStore({
  characterGenerationConfig: CHARACTER_GENERATION_CONFIG,
  recruitmentConfig: RECRUITMENT_CONFIG,
  randomSource: Math.random,
  characterIdFactory: createBrowserCharacterId,
})
