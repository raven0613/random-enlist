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
  CHARACTER_STAT_RANGES,
} from './characterStats.ts'
import type {
  CharacterStatName,
  CharacterStatRange,
} from './characterStats.ts'
import {
  PROFESSIONS,
} from './professions.ts'
import type {
  ProfessionConfig,
} from './professions.ts'

export interface CharacterGenerationConfig {
  readonly names: readonly string[]
  readonly portraits: readonly CharacterPortraitConfig[]
  readonly statRanges: Readonly<Record<CharacterStatName, CharacterStatRange>>
  readonly professions: readonly ProfessionConfig[]
  readonly basicAttacks: readonly BasicAttackConfig[]
  readonly activeSkills: readonly ActiveSkillConfig[]
  readonly passiveAbilities: readonly PassiveAbilityConfig[]
}

export const CHARACTER_GENERATION_CONFIG = {
  names: CHARACTER_NAMES,
  portraits: CHARACTER_PORTRAITS,
  statRanges: CHARACTER_STAT_RANGES,
  professions: PROFESSIONS,
  basicAttacks: BASIC_ATTACKS,
  activeSkills: ACTIVE_SKILLS,
  passiveAbilities: PASSIVE_ABILITIES,
} as const satisfies CharacterGenerationConfig
