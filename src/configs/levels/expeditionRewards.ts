import type {
  ExpeditionRewardConfig,
} from '../../service/levels/levelTypes.ts'

export const EXPEDITION_REWARDS = {
  defeatSalvageRate: 0.5,
  nodeLootMoney: {
    low: {
      combat: 18,
      elite: 30,
      event: 10,
      treasure: 18,
    },
    medium: {
      combat: 26,
      elite: 42,
      event: 14,
      treasure: 26,
    },
    high: {
      combat: 34,
      elite: 54,
      event: 18,
      treasure: 34,
    },
    final: {
      combat: 42,
      elite: 66,
      event: 22,
      treasure: 42,
    },
  },
} as const satisfies ExpeditionRewardConfig
