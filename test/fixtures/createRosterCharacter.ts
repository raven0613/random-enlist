import assert from 'node:assert/strict'
import {
  PROFESSIONS,
} from '../../src/configs/character/professions.ts'
import {
  CHARACTER_PORTRAITS,
} from '../../src/configs/character/characterPortraits.ts'
import {
  CHARACTER_STAT_RANGES,
} from '../../src/configs/character/characterStats.ts'
import {
  ACTIVE_SKILLS,
} from '../../src/configs/combat/activeSkills.ts'
import {
  BASIC_ATTACKS,
} from '../../src/configs/combat/basicAttacks.ts'
import {
  PASSIVE_ABILITIES,
} from '../../src/configs/combat/passiveAbilities.ts'
import type {
  CandidateCharacter,
  RosterCharacter,
} from '../../src/service/character/characterTypes.ts'

interface RosterCharacterOverrides {
  readonly activeSkillId?: RosterCharacter['activeSkillId']
  readonly activeSkillProgress?: RosterCharacter['activeSkillProgress']
  readonly lifetimeFusionExperienceReceived?:
    RosterCharacter['lifetimeFusionExperienceReceived']
  readonly passiveAbilityId?: RosterCharacter['passiveAbilityId']
  readonly passiveAbilityProgress?: RosterCharacter['passiveAbilityProgress']
  readonly portraitId?: RosterCharacter['portraitId']
  readonly professionId?: RosterCharacter['professionId']
}

export function createRosterCharacter(
  id: string,
  overrides: RosterCharacterOverrides = {},
): RosterCharacter {
  const profession = PROFESSIONS[0]
  const basicAttack = BASIC_ATTACKS[0]
  const activeSkill = ACTIVE_SKILLS[0]
  const passiveAbility = PASSIVE_ABILITIES[0]
  const portrait = CHARACTER_PORTRAITS[0]

  assert.ok(profession)
  assert.ok(basicAttack)
  assert.ok(activeSkill)
  assert.ok(passiveAbility)
  assert.ok(portrait)

  return {
    id,
    name: id,
    portraitId: overrides.portraitId ?? portrait.id,
    professionId: overrides.professionId ?? profession.id,
    stats: {
      health: CHARACTER_STAT_RANGES.health.min,
      attack: CHARACTER_STAT_RANGES.attack.min,
      defense: CHARACTER_STAT_RANGES.defense.min,
      attacksPerSecond: CHARACTER_STAT_RANGES.attacksPerSecond.min,
      movementSpeed: CHARACTER_STAT_RANGES.movementSpeed.min,
    },
    basicAttackId: basicAttack.id,
    activeSkillId: overrides.activeSkillId ?? activeSkill.id,
    activeSkillProgress: overrides.activeSkillProgress ?? {
      level: 1,
      experience: 0,
      branch: null,
    },
    passiveAbilityId:
      overrides.passiveAbilityId ?? passiveAbility.id,
    passiveAbilityProgress:
      overrides.passiveAbilityProgress ?? {
        level: 1,
        experience: 0,
      },
    lifetimeFusionExperienceReceived:
      overrides.lifetimeFusionExperienceReceived ?? 0,
    status: 'idle',
    recruitedAtRoundSeconds: 0,
    idleSinceRoundSeconds: 0,
  }
}

export function createCandidateCharacter(
  id: string,
  overrides: RosterCharacterOverrides = {},
): CandidateCharacter {
  const character = createRosterCharacter(id, overrides)

  return {
    ...character,
    status: 'candidate',
    recruitedAtRoundSeconds: null,
    idleSinceRoundSeconds: null,
  }
}
