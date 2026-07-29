import type {
  CandidateCharacter,
  RosterCharacter,
} from '../character/characterTypes.ts'

export interface RecruitmentBatch {
  readonly candidates: readonly CandidateCharacter[]
}

export type RecruitmentPhase =
  | {
      readonly status: 'closed'
    }
  | {
      readonly status: 'choosing_candidate'
      readonly batch: RecruitmentBatch
    }
  | {
      readonly status: 'choosing_replacement'
      readonly batch: RecruitmentBatch
      readonly selectedCandidateId: string
    }

export type OpenRecruitmentResult =
  | {
      readonly ok: true
    }
  | {
      readonly ok: false
      readonly reason:
        | 'batch_pending'
        | 'insufficient_funds'
        | 'roster_full'
    }

export type RecruitmentResolution =
  | {
      readonly ok: true
      readonly roster: readonly RosterCharacter[]
    }
  | {
      readonly ok: false
      readonly reason: 'candidate_not_found' | 'roster_full'
    }

export type SelectCandidateResult =
  | {
      readonly ok: true
    }
  | {
      readonly ok: false
      readonly reason:
        | 'candidate_not_found'
        | 'no_batch'
        | 'roster_full'
    }

export type ReplacementResolution =
  | {
      readonly ok: true
      readonly roster: readonly RosterCharacter[]
    }
  | {
      readonly ok: false
      readonly reason:
        | 'candidate_not_found'
        | 'roster_character_not_found'
    }

export type ConfirmReplacementResult =
  | {
      readonly ok: true
    }
  | {
      readonly ok: false
      readonly reason:
        | 'candidate_not_found'
        | 'no_replacement_pending'
        | 'roster_character_not_found'
    }

export type ReturnToCandidateSelectionResult =
  | {
      readonly ok: true
    }
  | {
      readonly ok: false
      readonly reason: 'no_replacement_pending'
    }
