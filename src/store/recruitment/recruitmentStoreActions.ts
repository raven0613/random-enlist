import type {
  ConfirmReplacementResult,
  OpenRecruitmentResult,
  RecruitmentPhase,
  ReturnToCandidateSelectionResult,
  SelectCandidateResult,
} from '../../service/recruitment/recruitmentTypes.ts'
import type {
  CharacterGenerationConfig,
} from '../../configs/character/characterGenerationConfig.ts'
import type {
  RecruitmentConfig,
} from '../../configs/recruitment/recruitmentConfig.ts'
import type {
  CharacterIdFactory,
  RandomSource,
  RosterCharacter,
} from '../../service/character/characterTypes.ts'
import type {
  EconomyAudit,
} from '../../service/economy/economyAudit.ts'
import {
  addRecruitmentSpending,
} from '../../service/economy/economyAudit.ts'
import {
  calculateRecruitmentCost,
} from '../../service/recruitment/calculateRecruitmentCost.ts'
import {
  generateRecruitmentBatch,
} from '../../service/recruitment/generateRecruitmentBatch.ts'
import {
  resolveReplacement,
  resolveRecruitment,
} from '../../service/recruitment/resolveRecruitment.ts'

export interface RecruitmentStoreActions {
  readonly openRecruitmentOverlay: () => void
  readonly closeRecruitmentOverlay: () => void
  readonly openRecruitment: () => OpenRecruitmentResult
  readonly selectCandidate: (
    candidateId: string,
  ) => SelectCandidateResult
  readonly confirmReplacement: (
    replacedCharacterId: string,
  ) => ConfirmReplacementResult
  readonly returnToCandidateSelection:
    () => ReturnToCandidateSelectionResult
}

export function createReturnToCandidateSelectionAction(
  getPhase: () => RecruitmentPhase,
  setPhase: (phase: RecruitmentPhase) => void,
): () => ReturnToCandidateSelectionResult {
  return () => {
    const phase = getPhase()

    if (phase.status !== 'choosing_replacement') {
      return {
        ok: false,
        reason: 'no_replacement_pending',
      }
    }

    setPhase({
      status: 'choosing_candidate',
      batch: phase.batch,
    })

    return {
      ok: true,
    }
  }
}

interface RecruitmentStoreSnapshot {
  readonly economyAudit: EconomyAudit
  readonly isRecruitmentOverlayOpen: boolean
  readonly money: number
  readonly nextRecruitmentCost: number
  readonly purchasedRecruitmentBatchCount: number
  readonly recruitmentPhase: RecruitmentPhase
  readonly roster: readonly RosterCharacter[]
  readonly rosterCapacity: number
  readonly roundElapsedSeconds: number
}

export function createRecruitmentStoreActions({
  characterGenerationConfig,
  characterIdFactory,
  get,
  randomSource,
  recruitmentConfig,
  set,
}: {
  readonly characterGenerationConfig: CharacterGenerationConfig
  readonly characterIdFactory: CharacterIdFactory
  readonly get: () => RecruitmentStoreSnapshot
  readonly randomSource: RandomSource
  readonly recruitmentConfig: RecruitmentConfig
  readonly set: (
    state: Partial<RecruitmentStoreSnapshot>,
  ) => void
}): RecruitmentStoreActions {
  return {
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
        isRecruitmentOverlayOpen: true,
      })

      return {
        ok: true,
      }
    },
    openRecruitmentOverlay: () => {
      if (get().recruitmentPhase.status === 'closed') {
        return
      }

      set({
        isRecruitmentOverlayOpen: true,
      })
    },
    closeRecruitmentOverlay: () => {
      set({
        isRecruitmentOverlayOpen: false,
      })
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
        isRecruitmentOverlayOpen: false,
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
        isRecruitmentOverlayOpen: false,
      })

      return {
        ok: true,
      }
    },
    returnToCandidateSelection:
      createReturnToCandidateSelectionAction(
        () => get().recruitmentPhase,
        (recruitmentPhase) => set({ recruitmentPhase }),
      ),
  }
}
