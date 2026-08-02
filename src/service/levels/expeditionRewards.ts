import type {
  ExpeditionRewardConfig,
  LevelDifficulty,
  LevelNodeType,
} from './levelTypes.ts'

export function getExpeditionNodeLootMoney({
  difficulty,
  nodeType,
  rewards,
}: {
  readonly difficulty: LevelDifficulty
  readonly nodeType: LevelNodeType
  readonly rewards: ExpeditionRewardConfig
}): number {
  if (nodeType === 'boss') {
    return 0
  }

  return rewards.nodeLootMoney[difficulty][nodeType]
}

export function calculateDefeatSalvageMoney({
  pendingLootMoney,
  salvageRate,
}: {
  readonly pendingLootMoney: number
  readonly salvageRate: number
}): number {
  if (
    !Number.isSafeInteger(pendingLootMoney)
    || pendingLootMoney < 0
  ) {
    throw new Error(
      'Cannot salvage expedition loot: pending money must be a '
      + 'non-negative safe integer',
    )
  }

  if (
    !Number.isFinite(salvageRate)
    || salvageRate < 0
    || salvageRate > 1
  ) {
    throw new Error(
      'Cannot salvage expedition loot: salvage rate must be '
      + 'between 0 and 1',
    )
  }

  return Math.floor(pendingLootMoney * salvageRate)
}
