import type {
  SaveValidationIssue,
} from '../saveTypes.ts'
import {
  getSavedLevelRuleCompatibility,
} from '../compatibility/levelRuleCompatibility.ts'
import {
  addSaveIssue,
  isRecord,
} from './saveValidationHelpers.ts'

export function validateLevelProgress(
  round: Record<string, unknown>,
  isLegacyAudit: boolean,
  issues: SaveValidationIssue[],
): void {
  if (!isRecord(round.roundMap)) {
    return
  }

  const sideStages = round.roundMap.sideStages
  const completedStageIds = round.completedStageIds

  if (!Array.isArray(sideStages)) {
    return
  }

  if (!Array.isArray(completedStageIds)) {
    return
  }

  const uniqueCompletedIds = new Set(
    completedStageIds.filter(
      (stageId): stageId is string =>
        typeof stageId === 'string',
    ),
  )

  if (uniqueCompletedIds.size !== completedStageIds.length) {
    addSaveIssue(issues, {
      code: 'COMPLETED_STAGE_DUPLICATE',
      path: 'currentRound.completedStageIds',
      actualValue: completedStageIds.length,
      expected: 'unique completed stage ids',
    })
  }

  const sideStageIds = new Set(
    sideStages.flatMap((stage) =>
      isRecord(stage) && typeof stage.id === 'string'
        ? [stage.id]
        : []
    ),
  )
  const completedSideIds = new Set(
    [...uniqueCompletedIds].filter((stageId) =>
      sideStageIds.has(stageId)
    ),
  )

  if (completedSideIds.size !== uniqueCompletedIds.size) {
    addSaveIssue(issues, {
      code: 'COMPLETED_STAGE_NOT_FOUND',
      path: 'currentRound.completedStageIds',
      actualValue: completedStageIds,
      expected: 'only generated side-stage ids',
    })
  }

  const completedReward = sideStages.reduce((total, stage) => {
    if (
      !isRecord(stage)
      || typeof stage.id !== 'string'
      || typeof stage.completionMoney !== 'number'
      || !completedSideIds.has(stage.id)
    ) {
      return total
    }

    return total + stage.completionMoney
  }, 0)
  const finalReward =
    round.isFinalMissionCompleted === true
    && isRecord(round.roundMap.finalStage)
    && typeof round.roundMap.finalStage.completionMoney === 'number'
      ? round.roundMap.finalStage.completionMoney
      : 0
  const auditedStageReward = isRecord(round.economyAudit)
    ? round.economyAudit.stageRewardIncome
    : undefined

  if (
    !isLegacyAudit
    && auditedStageReward !== completedReward + finalReward
  ) {
    addSaveIssue(issues, {
      code: 'ECONOMY_STAGE_REWARD_MISMATCH',
      path: 'currentRound.economyAudit.stageRewardIncome',
      actualValue: auditedStageReward,
      expected:
        `the completed-stage reward ${completedReward + finalReward}`,
    })
  }

  const savedRules = getSavedLevelRuleCompatibility(
    round.roundMap.rulesVersion,
  )
  const shouldUnlockFinal = savedRules === null
    ? null
    : completedSideIds.size
        >= savedRules.finalStageUnlockBossCount
      || round.isFinalMissionCompleted === true

  if (
    shouldUnlockFinal !== null
    && round.isFinalStageUnlocked !== shouldUnlockFinal
  ) {
    addSaveIssue(issues, {
      code: 'FINAL_STAGE_UNLOCK_MISMATCH',
      path: 'currentRound.isFinalStageUnlocked',
      actualValue: round.isFinalStageUnlocked,
      expected: String(shouldUnlockFinal),
    })
  }
}
