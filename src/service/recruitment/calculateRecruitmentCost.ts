import type {
  RecruitmentConfig,
} from '../../configs/recruitment/recruitmentConfig.ts'

export function calculateRecruitmentCost(
  config: RecruitmentConfig,
  purchasedBatchCount: number,
): number {
  if (
    !Number.isInteger(purchasedBatchCount)
    || purchasedBatchCount < 0
  ) {
    throw new Error(
      'Cannot calculate recruitment cost: purchased batch count must be a non-negative integer',
    )
  }

  return config.firstBatchCost
    + config.costIncreasePerBatch * purchasedBatchCount
}
