import type {
  LevelContentConfig,
} from '../../levels/levelTypes.ts'
import type {
  SaveValidationIssue,
} from '../saveTypes.ts'
import {
  addSaveIssue,
  isRecord,
} from './saveValidationHelpers.ts'

function validateStageConfig(
  stage: unknown,
  path: string,
  expected: {
    readonly id: string
    readonly difficulty: string
    readonly completionMoney: number
  },
  issues: SaveValidationIssue[],
): void {
  if (!isRecord(stage)) {
    return
  }

  const expectedStageId = `stage:${expected.id}`
  const fields = [
    ['id', expectedStageId],
    ['blueprintId', expected.id],
    ['difficulty', expected.difficulty],
    ['completionMoney', expected.completionMoney],
  ] as const

  fields.forEach(([key, expectedValue]) => {
    if (stage[key] !== expectedValue) {
      addSaveIssue(issues, {
        code: 'LEVEL_STAGE_CONFIG_MISMATCH',
        path: `${path}.${key}`,
        actualValue: stage[key],
        expected: String(expectedValue),
      })
    }
  })
}

export function validateLevelProgress(
  round: Record<string, unknown>,
  content: LevelContentConfig,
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

  if (sideStages.length !== content.rules.sideStageCount) {
    addSaveIssue(issues, {
      code: 'LEVEL_STAGE_COUNT_INVALID',
      path: 'currentRound.roundMap.sideStages',
      actualValue: sideStages.length,
      expected: `${content.rules.sideStageCount} side stages`,
    })
  }

  sideStages.forEach((stage, index) => {
    if (!isRecord(stage) || typeof stage.blueprintId !== 'string') {
      return
    }

    const blueprint = content.stageBlueprints.find(
      ({ id }) => id === stage.blueprintId,
    )

    if (blueprint === undefined) {
      addSaveIssue(issues, {
        code: 'LEVEL_BLUEPRINT_UNKNOWN',
        path:
          `currentRound.roundMap.sideStages[${index}].blueprintId`,
        actualValue: stage.blueprintId,
        expected: 'a configured stage blueprint',
      })
      return
    }

    validateStageConfig(
      stage,
      `currentRound.roundMap.sideStages[${index}]`,
      blueprint,
      issues,
    )
  })

  validateStageConfig(
    round.roundMap.finalStage,
    'currentRound.roundMap.finalStage',
    {
      id: content.finalMission.id,
      difficulty: 'final',
      completionMoney: content.finalMission.completionMoney,
    },
    issues,
  )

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

  const shouldUnlockFinal =
    completedSideIds.size
      >= content.rules.finalStageUnlockBossCount
    || round.isFinalMissionCompleted === true

  if (round.isFinalStageUnlocked !== shouldUnlockFinal) {
    addSaveIssue(issues, {
      code: 'FINAL_STAGE_UNLOCK_MISMATCH',
      path: 'currentRound.isFinalStageUnlocked',
      actualValue: round.isFinalStageUnlocked,
      expected: String(shouldUnlockFinal),
    })
  }
}
