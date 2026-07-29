export interface EconomyAudit {
  readonly initialMoney: number
  readonly duesIncome: number
  readonly stageRewardIncome: number
  readonly recruitmentSpending: number
  readonly legacyBaseline?: true
}

export function createEconomyAudit(
  initialMoney: number,
): EconomyAudit {
  return {
    initialMoney,
    duesIncome: 0,
    stageRewardIncome: 0,
    recruitmentSpending: 0,
  }
}

export function calculateAuditedMoney(
  audit: EconomyAudit,
): number {
  return audit.initialMoney
    + audit.duesIncome
    + audit.stageRewardIncome
    - audit.recruitmentSpending
}

export function addDuesIncome(
  audit: EconomyAudit,
  amount: number,
): EconomyAudit {
  return {
    ...audit,
    duesIncome: audit.duesIncome + amount,
  }
}

export function addStageRewardIncome(
  audit: EconomyAudit,
  amount: number,
): EconomyAudit {
  return {
    ...audit,
    stageRewardIncome: audit.stageRewardIncome + amount,
  }
}

export function addRecruitmentSpending(
  audit: EconomyAudit,
  amount: number,
): EconomyAudit {
  return {
    ...audit,
    recruitmentSpending: audit.recruitmentSpending + amount,
  }
}
