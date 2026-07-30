import assert from 'node:assert/strict'
import test from 'node:test'
import {
  PROFESSIONS,
} from '../../../src/configs/character/professions.ts'
import {
  getRosterMemberCardPresentation,
} from '../../../src/components/roster/rosterMemberCardPresentation.ts'
import {
  createRosterCharacter,
} from '../../fixtures/createRosterCharacter.ts'

test('keeps dues, four stats, and current skill levels in roster card data', () => {
  const character = createRosterCharacter('member', {
    activeSkillProgress: {
      level: 4,
      experience: 0,
      branch: null,
    },
    passiveAbilityProgress: {
      level: 3,
      experience: 0,
    },
  })
  const profession = PROFESSIONS.find(
    ({ id }) => id === character.professionId,
  )
  assert.ok(profession)

  const presentation =
    getRosterMemberCardPresentation(character)

  assert.equal(
    presentation.duesPerSecond,
    profession.baseDuesPerSecond,
  )
  assert.deepEqual(
    presentation.stats.map(({ id }) => id),
    ['health', 'attack', 'defense', 'attacksPerSecond'],
  )
  assert.deepEqual(
    presentation.abilities.map(({ level }) => level),
    [null, 4, 3],
  )
})
