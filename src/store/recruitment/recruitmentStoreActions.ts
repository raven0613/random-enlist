import type {
  ConfirmReplacementResult,
  OpenRecruitmentResult,
  RecruitmentPhase,
  ReturnToCandidateSelectionResult,
  SelectCandidateResult,
} from '../../service/recruitment/recruitmentTypes.ts'

export interface RecruitmentStoreActions {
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
