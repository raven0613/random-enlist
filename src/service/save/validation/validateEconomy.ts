import {
  calculateAuditedMoney,
} from '../../economy/economyAudit.ts'
import type {
  SaveValidationIssue,
} from '../saveTypes.ts'
import {
  addSaveIssue,
  requireFiniteNumberField,
  requireRecordField,
} from './saveValidationHelpers.ts'
import type {
  SaveValidationDependencies,
} from './saveValidationTypes.ts'

export function validateEconomy(
  round: Record<string, unknown>,
  dependencies: Pick<
    SaveValidationDependencies,
    'characterGenerationConfig' | 'recruitmentConfig'
  >,
  isLegacyAudit: boolean,
  issues: SaveValidationIssue[],
): void {
  const money = requireFiniteNumberField(
    round,
    'money',
    'currentRound',
    issues,
    {
      minimum: 0,
    },
  )
  const audit = requireRecordField(
    round,
    'economyAudit',
    'currentRound',
    issues,
  )

  if (audit === null) {
    return
  }

  const values = {
    initialMoney: requireFiniteNumberField(
      audit,
      'initialMoney',
      'currentRound.economyAudit',
      issues,
      { minimum: 0 },
    ),
    duesIncome: requireFiniteNumberField(
      audit,
      'duesIncome',
      'currentRound.economyAudit',
      issues,
      { minimum: 0 },
    ),
    stageRewardIncome: requireFiniteNumberField(
      audit,
      'stageRewardIncome',
      'currentRound.economyAudit',
      issues,
      { minimum: 0 },
    ),
    recruitmentSpending: requireFiniteNumberField(
      audit,
      'recruitmentSpending',
      'currentRound.economyAudit',
      issues,
      { minimum: 0 },
    ),
  }

  if (
    money === null
    || Object.values(values).some((value) => value === null)
  ) {
    return
  }

  const auditedMoney = calculateAuditedMoney({
    initialMoney: values.initialMoney!,
    duesIncome: values.duesIncome!,
    stageRewardIncome: values.stageRewardIncome!,
    recruitmentSpending: values.recruitmentSpending!,
  })

  if (Math.abs(auditedMoney - money) > 1e-8) {
    addSaveIssue(issues, {
      code: 'ECONOMY_BALANCE_MISMATCH',
      path: 'currentRound.money',
      actualValue: money,
      expected: `the audited balance ${auditedMoney}`,
    })
  }

  if (
    !isLegacyAudit
    && values.initialMoney
      !== dependencies.recruitmentConfig.initialMoney
  ) {
    addSaveIssue(issues, {
      code: 'ECONOMY_INITIAL_BALANCE_MISMATCH',
      path: 'currentRound.economyAudit.initialMoney',
      actualValue: values.initialMoney,
      expected: String(
        dependencies.recruitmentConfig.initialMoney,
      ),
    })
  }

  const purchasedCount = round.purchasedRecruitmentBatchCount

  if (
    typeof purchasedCount === 'number'
    && Number.isSafeInteger(purchasedCount)
    && !isLegacyAudit
  ) {
    const expectedSpending =
      purchasedCount
        * dependencies.recruitmentConfig.firstBatchCost
      + dependencies.recruitmentConfig.costIncreasePerBatch
        * purchasedCount * (purchasedCount - 1) / 2

    if (
      Math.abs(
        values.recruitmentSpending! - expectedSpending,
      ) > 1e-8
    ) {
      addSaveIssue(issues, {
        code: 'ECONOMY_RECRUITMENT_SPENDING_MISMATCH',
        path: 'currentRound.economyAudit.recruitmentSpending',
        actualValue: values.recruitmentSpending,
        expected:
          `the cost of ${purchasedCount} recruitment batches (${expectedSpending})`,
      })
    }
  }

  const elapsedSeconds = round.roundElapsedSeconds
  const capacity = round.rosterCapacity

  if (
    !isLegacyAudit
    && typeof elapsedSeconds === 'number'
    && typeof capacity === 'number'
  ) {
    const maximumDuesPerSecond = Math.max(
      ...dependencies.characterGenerationConfig.professions.map(
        ({ baseDuesPerSecond }) => baseDuesPerSecond,
      ),
    )
    const maximumDuesIncome =
      elapsedSeconds * capacity * maximumDuesPerSecond

    if (values.duesIncome! > maximumDuesIncome + 1e-8) {
      addSaveIssue(issues, {
        code: 'ECONOMY_DUES_INCOME_INVALID',
        path: 'currentRound.economyAudit.duesIncome',
        actualValue: values.duesIncome,
        expected:
          `at most ${maximumDuesIncome} for the saved elapsed time and capacity`,
      })
    }
  }
}
