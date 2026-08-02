import type {
  ExpeditionBattleSettlement,
  ExpeditionRewardConfig,
} from './levelTypes.ts'
import {
  calculateDefeatSalvageMoney,
} from './expeditionRewards.ts'

export function createNodeVictorySettlement({
  nodeLootMoney,
  pendingLootMoney,
}: {
  readonly nodeLootMoney: number
  readonly pendingLootMoney: number
}): Extract<
  ExpeditionBattleSettlement,
  { readonly kind: 'node_victory' }
> {
  return {
    kind: 'node_victory',
    nodeLootMoney,
    pendingLootMoney,
  }
}

export function createBossVictorySettlement({
  completionMoney,
  pendingLootMoney,
}: {
  readonly completionMoney: number
  readonly pendingLootMoney: number
}): Extract<
  ExpeditionBattleSettlement,
  { readonly kind: 'boss_victory' }
> {
  return {
    kind: 'boss_victory',
    pendingLootMoney,
    returnedMoney: pendingLootMoney,
    completionMoney,
  }
}

export function createDefeatSettlement({
  pendingLootMoney,
  rewards,
}: {
  readonly pendingLootMoney: number
  readonly rewards: ExpeditionRewardConfig
}): Extract<
  ExpeditionBattleSettlement,
  { readonly kind: 'defeat' }
> {
  const returnedMoney = calculateDefeatSalvageMoney({
    pendingLootMoney,
    salvageRate: rewards.defeatSalvageRate,
  })

  return {
    kind: 'defeat',
    pendingLootMoney,
    salvageRate: rewards.defeatSalvageRate,
    returnedMoney,
    lostMoney: pendingLootMoney - returnedMoney,
  }
}
