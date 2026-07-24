export interface RecruitmentConfig {
  readonly initialMoney: number
  readonly initialRosterCapacity: number
  readonly candidatesPerBatch: number
  readonly firstBatchCost: number
  readonly costIncreasePerBatch: number
  readonly idleBeforeWorkSeconds: number
}

export const RECRUITMENT_CONFIG = {
  initialMoney: 120,
  initialRosterCapacity: 8,
  candidatesPerBatch: 3,
  firstBatchCost: 30,
  costIncreasePerBatch: 15,
  idleBeforeWorkSeconds: 5,
} as const satisfies RecruitmentConfig
