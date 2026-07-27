import type {
  RecruitmentPhase,
} from '../../service/recruitment/recruitmentTypes.ts'

export function getFusionCandidateBatch(
  recruitmentPhase: RecruitmentPhase,
) {
  return recruitmentPhase.status === 'choosing_candidate'
    ? recruitmentPhase.batch
    : null
}
