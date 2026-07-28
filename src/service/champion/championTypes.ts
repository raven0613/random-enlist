import type {
  ActiveSkillBranch,
  ActiveSkillId,
} from '../../configs/combat/activeSkills.ts'
import type {
  BasicAttackId,
} from '../../configs/combat/basicAttacks.ts'
import type {
  PassiveAbilityId,
} from '../../configs/combat/passiveAbilities.ts'
import type {
  CharacterPortraitId,
} from '../../configs/character/characterPortraits.ts'
import type {
  ProfessionId,
} from '../../configs/character/professions.ts'
import type {
  CharacterRarityId,
} from '../../configs/character/characterRarities.ts'
import type {
  CharacterStats,
} from '../character/characterTypes.ts'

export interface ChampionMemberSnapshot {
  readonly id: string
  readonly name: string
  readonly portraitId: CharacterPortraitId
  readonly professionId: ProfessionId
  readonly rarity: CharacterRarityId
  readonly formationPositionX: number
  readonly stats: CharacterStats
  readonly basicAttackId: BasicAttackId
  readonly activeSkillId: ActiveSkillId
  readonly activeSkillLevel: number
  readonly activeSkillBranch: ActiveSkillBranch | null
  readonly passiveAbilityId: PassiveAbilityId
  readonly passiveAbilityLevel: number
}

export interface ChampionChallengerSnapshot {
  readonly id: string
  readonly name: string
  readonly members: readonly ChampionMemberSnapshot[]
}

export interface ChampionSnapshot
  extends ChampionChallengerSnapshot {
  readonly rulesVersion: number
  readonly createdRoundSequence: number
  readonly roundsDefended: number
}

export type StartChampionChallengeResult =
  | {
      readonly ok: true
    }
  | {
      readonly ok: false
      readonly reason: 'battle_unavailable' | 'formation_incomplete'
    }
  | {
      readonly ok: false
      readonly reason: 'invalid_challenger'
      readonly message: string
    }
