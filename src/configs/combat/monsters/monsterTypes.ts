import type {
  ActiveSkillBranch,
  ActiveSkillId,
} from '../activeSkills.ts'
import type {
  BasicAttackId,
} from '../basicAttacks.ts'
import type {
  PassiveAbilityLoadout,
} from '../passiveAbilities.ts'
import type {
  CharacterStats,
} from '../../../service/character/characterTypes.ts'
import type {
  MONSTERS,
} from './monsterDefinitions.ts'

export type MonsterChallengeRole =
  | 'frontline'
  | 'backline'
  | 'swarm'
  | 'burst'
  | 'sustain'
  | 'control'
  | 'positioning'
  | 'single_target'

export interface MonsterConfig {
  readonly id: string
  readonly displayName: string
  readonly challengeRoles: readonly MonsterChallengeRole[]
  readonly stats: CharacterStats
  readonly unitWidth: number
  readonly basicAttackId: BasicAttackId
  readonly activeSkillId: ActiveSkillId
  readonly activeSkillLevel: number
  readonly activeSkillBranch: ActiveSkillBranch | null
  readonly passiveAbilities: readonly PassiveAbilityLoadout[]
}

export type MonsterId = (typeof MONSTERS)[number]['id']
