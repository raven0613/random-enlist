import {
  BOSS_MONSTERS,
} from './bossMonsterDefinitions.ts'
import {
  COMMON_MONSTERS,
} from './commonMonsterDefinitions.ts'
import type {
  MonsterConfig,
} from './monsterTypes.ts'

export const MONSTERS = [
  ...COMMON_MONSTERS,
  ...BOSS_MONSTERS,
] as const satisfies readonly MonsterConfig[]
