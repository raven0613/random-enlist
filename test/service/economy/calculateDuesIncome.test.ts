import assert from 'node:assert/strict'
import test from 'node:test'
import {
  PROFESSIONS,
} from '../../../src/configs/character/professions.ts'
import {
  CHARACTER_STAT_RANGES,
} from '../../../src/configs/character/characterStats.ts'
import {
  ACTIVE_SKILLS,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  BASIC_ATTACKS,
} from '../../../src/configs/combat/basicAttacks.ts'
import {
  PASSIVE_ABILITIES,
} from '../../../src/configs/combat/passiveAbilities.ts'
import type {
  CharacterStatus,
  RosterCharacter,
} from '../../../src/service/character/characterTypes.ts'
import {
  calculateDuesIncome,
  calculateTotalDuesPerSecond,
} from '../../../src/service/economy/calculateDuesIncome.ts'

const ROSTER_STATUSES: readonly Exclude<CharacterStatus, 'candidate'>[] = [
  'idle',
  'working',
  'fighting',
  'reserve',
  'training',
  'dispatching',
  'preparing_fusion',
  'recovering',
  'champion_member',
]

function createRosterCharacter(
  status: Exclude<CharacterStatus, 'candidate'>,
  index: number,
): RosterCharacter {
  const profession = PROFESSIONS[index % PROFESSIONS.length]
  const basicAttack = BASIC_ATTACKS[0]
  const activeSkill = ACTIVE_SKILLS[0]
  const passiveAbility = PASSIVE_ABILITIES[0]

  assert.ok(profession)
  assert.ok(basicAttack)
  assert.ok(activeSkill)
  assert.ok(passiveAbility)

  return {
    id: `roster-${index}`,
    name: `Member ${index}`,
    professionId: profession.id,
    stats: {
      health: CHARACTER_STAT_RANGES.health.min,
      attack: CHARACTER_STAT_RANGES.attack.min,
      defense: CHARACTER_STAT_RANGES.defense.min,
      attacksPerSecond: CHARACTER_STAT_RANGES.attacksPerSecond.min,
      movementSpeed: CHARACTER_STAT_RANGES.movementSpeed.min,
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
    status,
    recruitedAtRoundSeconds: 0,
    idleSinceRoundSeconds: status === 'idle' ? 0 : null,
  }
}

test('counts dues from every formal roster status', () => {
  const roster = ROSTER_STATUSES.map(createRosterCharacter)
  const expectedDuesPerSecond = roster.reduce((total, character) => {
    const profession = PROFESSIONS.find(
      ({ id }) => id === character.professionId,
    )

    assert.ok(profession)
    return total + profession.baseDuesPerSecond
  }, 0)

  assert.equal(
    calculateTotalDuesPerSecond(roster, PROFESSIONS),
    expectedDuesPerSecond,
  )
})

test('calculates income from elapsed game time without mutating the roster', () => {
  const roster = [
    createRosterCharacter('idle', 0),
    createRosterCharacter('dispatching', 1),
  ]
  const rosterBeforeCalculation = structuredClone(roster)
  const elapsedSeconds = 2.5

  const income = calculateDuesIncome(
    roster,
    elapsedSeconds,
    PROFESSIONS,
  )

  assert.equal(
    income,
    calculateTotalDuesPerSecond(roster, PROFESSIONS) * elapsedSeconds,
  )
  assert.deepEqual(roster, rosterBeforeCalculation)
})

test('rejects invalid elapsed game time with context', () => {
  assert.throws(
    () => calculateDuesIncome([], -1, PROFESSIONS),
    /Cannot calculate dues income: elapsed seconds must be a non-negative finite number/,
  )
})
