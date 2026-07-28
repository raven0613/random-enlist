import {
  ACTIVE_SKILLS,
} from '../combat/activeSkills.ts'
import type {
  ActiveSkillConfig,
} from '../combat/activeSkills.ts'
import {
  BASIC_ATTACKS,
} from '../combat/basicAttacks.ts'
import type {
  BasicAttackConfig,
} from '../combat/basicAttacks.ts'
import {
  PASSIVE_ABILITIES,
} from '../combat/passiveAbilities.ts'
import type {
  PassiveAbilityConfig,
} from '../combat/passiveAbilities.ts'
import {
  CHARACTER_NAMES,
} from './characterNames.ts'
import {
  CHARACTER_PORTRAITS,
} from './characterPortraits.ts'
import type {
  CharacterPortraitConfig,
} from './characterPortraits.ts'
import {
  CHARACTER_ALLOCATABLE_STATS,
  PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
} from './characterStats.ts'
import type {
  CharacterStatConfigs,
} from './characterStats.ts'
import {
  CHARACTER_RARITIES,
  CHARACTER_RARITY_SYSTEM_CONFIG,
} from './characterRarities.ts'
import type {
  CharacterRarityConfig,
  CharacterRaritySystemConfig,
} from './characterRarities.ts'
import {
  PROFESSIONS,
} from './professions.ts'
import type {
  ProfessionConfig,
} from './professions.ts'

export interface CharacterGenerationConfig {
  readonly names: readonly string[]
  readonly portraits: readonly CharacterPortraitConfig[]
  readonly rarities: readonly CharacterRarityConfig[]
  readonly raritySystem: CharacterRaritySystemConfig
  readonly statConfigs: CharacterStatConfigs
  readonly fixedMovementSpeed: number
  readonly professions: readonly ProfessionConfig[]
  readonly basicAttacks: readonly BasicAttackConfig[]
  readonly activeSkills: readonly ActiveSkillConfig[]
  readonly passiveAbilities: readonly PassiveAbilityConfig[]
}

export const CHARACTER_GENERATION_CONFIG = {
  names: CHARACTER_NAMES,
  portraits: CHARACTER_PORTRAITS,
  rarities: CHARACTER_RARITIES,
  raritySystem: CHARACTER_RARITY_SYSTEM_CONFIG,
  statConfigs: CHARACTER_ALLOCATABLE_STATS,
  fixedMovementSpeed: PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
  professions: PROFESSIONS,
  basicAttacks: BASIC_ATTACKS,
  activeSkills: ACTIVE_SKILLS,
  passiveAbilities: PASSIVE_ABILITIES,
} as const satisfies CharacterGenerationConfig
