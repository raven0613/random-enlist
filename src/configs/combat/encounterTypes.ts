import type {
  ActiveSkillBranch,
} from './activeSkills.ts'
import type {
  PassiveAbilityLoadout,
} from './passiveAbilities.ts'
import type {
  MonsterChallengeRole,
} from './monsters.ts'

export interface EncounterEnemyStatMultipliers {
  readonly health: number
  readonly attack: number
  readonly defense: number
}

export interface EncounterEnemyConfig {
  readonly instanceId: string
  readonly monsterId: string
  readonly positionRatio: number
  readonly statMultiplier?: number
  readonly statMultipliers?: EncounterEnemyStatMultipliers
  readonly activeSkillLevel: number
  readonly activeSkillBranch: ActiveSkillBranch | null
  readonly passiveAbilities: readonly PassiveAbilityLoadout[]
}

export interface EncounterWaveConfig {
  readonly id: string
  readonly arrivalTimeSeconds: number
  readonly enemies: readonly EncounterEnemyConfig[]
}

export interface EncounterConfig {
  readonly id: string
  readonly displayName: string
  readonly challengeTags: readonly MonsterChallengeRole[]
  readonly waves: readonly EncounterWaveConfig[]
}
