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
  ProfessionId,
} from '../../configs/character/professions.ts'
import type {
  CharacterPortraitId,
} from '../../configs/character/characterPortraits.ts'
import type {
  CharacterRarityId,
} from '../../configs/character/characterRarities.ts'

export type RandomSource = () => number
export type CharacterIdFactory = () => string

export type CharacterStatus =
  | 'candidate'
  | 'idle'
  | 'working'
  | 'fighting'
  | 'reserve'
  | 'training'
  | 'dispatching'
  | 'preparing_fusion'
  | 'recovering'
  | 'champion_member'

export interface CharacterStats {
  readonly health: number
  readonly attack: number
  readonly defense: number
  readonly attacksPerSecond: number
  readonly movementSpeed: number
}

export interface SkillProgress {
  readonly level: number
  readonly experience: number
}

export interface ActiveSkillProgress extends SkillProgress {
  readonly branch: ActiveSkillBranch | null
}

export interface CharacterData {
  readonly id: string
  readonly name: string
  readonly portraitId: CharacterPortraitId
  readonly professionId: ProfessionId
  readonly rarity: CharacterRarityId
  readonly stats: CharacterStats
  readonly basicAttackId: BasicAttackId
  readonly activeSkillId: ActiveSkillId
  readonly activeSkillProgress: ActiveSkillProgress
  readonly passiveAbilityId: PassiveAbilityId
  readonly passiveAbilityProgress: SkillProgress
  readonly lifetimeFusionExperienceReceived: number
}

export interface CandidateCharacter extends CharacterData {
  readonly status: 'candidate'
  readonly recruitedAtRoundSeconds: null
  readonly idleSinceRoundSeconds: null
}

export interface RosterCharacter extends CharacterData {
  readonly status: Exclude<CharacterStatus, 'candidate'>
  readonly recruitedAtRoundSeconds: number
  readonly idleSinceRoundSeconds: number | null
}
