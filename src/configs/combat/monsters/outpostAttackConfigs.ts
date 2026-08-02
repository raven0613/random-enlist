import type {
  MonsterOutpostAttackConfig,
} from './monsterTypes.ts'

export const OUTPOST_ATTACK_CONFIGS = {
  delayed: {
    initialWindupSeconds: 2,
    repeatIntervalSeconds: 3.5,
  },
  standard: {
    initialWindupSeconds: 1.5,
    repeatIntervalSeconds: 3,
  },
  pressure: {
    initialWindupSeconds: 1.2,
    repeatIntervalSeconds: 2.6,
  },
  leader: {
    initialWindupSeconds: 1,
    repeatIntervalSeconds: 2.4,
  },
} as const satisfies Readonly<
  Record<string, MonsterOutpostAttackConfig>
>
