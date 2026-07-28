import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CHARACTER_ALLOCATABLE_STATS,
  PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
} from '../../../src/configs/character/characterStats.ts'
import {
  CHARACTER_RARITIES,
} from '../../../src/configs/character/characterRarities.ts'
import {
  ACTIVE_SKILLS,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  BASIC_ATTACKS,
} from '../../../src/configs/combat/basicAttacks.ts'
import {
  PASSIVE_ABILITIES,
} from '../../../src/configs/combat/passiveAbilities.ts'
import {
  RECRUITMENT_CONFIG,
} from '../../../src/configs/recruitment/recruitmentConfig.ts'
import type {
  RosterCharacter,
} from '../../../src/service/character/characterTypes.ts'
import {
  advanceCharacterStatuses,
} from '../../../src/service/character/advanceCharacterStatuses.ts'

function createRosterCharacter(
  overrides: Partial<RosterCharacter> = {},
): RosterCharacter {
  const basicAttack = BASIC_ATTACKS[0]
  const activeSkill = ACTIVE_SKILLS[0]
  const passiveAbility = PASSIVE_ABILITIES[0]

  assert.ok(basicAttack)
  assert.ok(activeSkill)
  assert.ok(passiveAbility)

  return {
    id: 'roster-character',
    name: 'Member',
    professionId: 'engineer',
    rarity: CHARACTER_RARITIES[0].id,
    stats: {
      health: CHARACTER_ALLOCATABLE_STATS.health.base,
      attack: CHARACTER_ALLOCATABLE_STATS.attack.base,
      defense: CHARACTER_ALLOCATABLE_STATS.defense.base,
      attacksPerSecond:
        CHARACTER_ALLOCATABLE_STATS.attacksPerSecond.base,
      movementSpeed: PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
    },
    basicAttackId: basicAttack.id,
    activeSkillId: activeSkill.id,
    activeSkillProgress: {
      level: 1,
      experience: 0,
      branch: null,
    },
    passiveAbilityId: passiveAbility.id,
    passiveAbilityProgress: {
      level: 1,
      experience: 0,
    },
    status: 'idle',
    recruitedAtRoundSeconds: 0,
    idleSinceRoundSeconds: 0,
    ...overrides,
  }
}

test('keeps an idle character idle before the configured duration', () => {
  const character = createRosterCharacter()
  const roster = [character]
  const currentRoundSeconds =
    RECRUITMENT_CONFIG.idleBeforeWorkSeconds / 2

  const result = advanceCharacterStatuses(
    roster,
    currentRoundSeconds,
    RECRUITMENT_CONFIG.idleBeforeWorkSeconds,
  )

  assert.equal(result[0]?.status, 'idle')
  assert.equal(result, roster)
})

test('moves an idle character to work at the configured duration', () => {
  const character = createRosterCharacter()

  const result = advanceCharacterStatuses(
    [character],
    RECRUITMENT_CONFIG.idleBeforeWorkSeconds,
    RECRUITMENT_CONFIG.idleBeforeWorkSeconds,
  )

  assert.equal(result[0]?.status, 'working')
  assert.equal(result[0]?.idleSinceRoundSeconds, null)
  assert.equal(character.status, 'idle')
})

test('does not alter a character performing another activity', () => {
  const character = createRosterCharacter({
    status: 'dispatching',
    idleSinceRoundSeconds: null,
  })

  const result = advanceCharacterStatuses(
    [character],
    RECRUITMENT_CONFIG.idleBeforeWorkSeconds,
    RECRUITMENT_CONFIG.idleBeforeWorkSeconds,
  )

  assert.equal(result[0], character)
})
