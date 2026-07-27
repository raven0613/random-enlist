import type {
  ActiveSkillBranch,
  ActiveSkillId,
} from './activeSkills.ts'
import type {
  BasicAttackId,
} from './basicAttacks.ts'
import type {
  PassiveAbilityLoadout,
} from './passiveAbilities.ts'
import type {
  CharacterStats,
} from '../../service/character/characterTypes.ts'

export interface MonsterConfig {
  readonly id: string
  readonly displayName: string
  readonly stats: CharacterStats
  readonly unitWidth: number
  readonly basicAttackId: BasicAttackId
  readonly activeSkillId: ActiveSkillId
  readonly activeSkillLevel: number
  readonly activeSkillBranch: ActiveSkillBranch | null
  readonly passiveAbilities: readonly PassiveAbilityLoadout[]
}

export const MONSTERS = [
  {
    id: 'moss_slime',
    displayName: '苔原史萊姆',
    stats: {
      health: 64,
      attack: 7,
      defense: 3,
      attacksPerSecond: 0.9,
      movementSpeed: 72,
    },
    unitWidth: 4.4,
    basicAttackId: 'slash',
    activeSkillId: 'shield_bash',
    activeSkillLevel: 1,
    activeSkillBranch: null,
    passiveAbilities: [],
  },
  {
    id: 'iron_tusk',
    displayName: '鐵牙巨豬',
    stats: {
      health: 145,
      attack: 13,
      defense: 9,
      attacksPerSecond: 0.65,
      movementSpeed: 82,
    },
    unitWidth: 7,
    basicAttackId: 'heavy_hammer',
    activeSkillId: 'shield_bash',
    activeSkillLevel: 1,
    activeSkillBranch: null,
    passiveAbilities: [{
      id: 'robust_physique',
      level: 1,
    }],
  },
  {
    id: 'ruin_archer',
    displayName: '遺跡弓手',
    stats: {
      health: 76,
      attack: 10,
      defense: 4,
      attacksPerSecond: 0.85,
      movementSpeed: 88,
    },
    unitWidth: 4,
    basicAttackId: 'piercing_shot',
    activeSkillId: 'gale_arrow',
    activeSkillLevel: 1,
    activeSkillBranch: null,
    passiveAbilities: [{
      id: 'light_step',
      level: 1,
    }],
  },
  {
    id: 'ember_shaman',
    displayName: '餘燼薩滿',
    stats: {
      health: 88,
      attack: 11,
      defense: 5,
      attacksPerSecond: 0.75,
      movementSpeed: 70,
    },
    unitWidth: 4.6,
    basicAttackId: 'magic_bolt',
    activeSkillId: 'explosive_fireball',
    activeSkillLevel: 1,
    activeSkillBranch: null,
    passiveAbilities: [{
      id: 'calm_focus',
      level: 1,
    }],
  },
] as const satisfies readonly MonsterConfig[]

export type MonsterId = (typeof MONSTERS)[number]['id']
