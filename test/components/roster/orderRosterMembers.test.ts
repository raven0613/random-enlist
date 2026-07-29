import assert from 'node:assert/strict'
import test from 'node:test'
import {
  orderRosterMembersByFormation,
} from '../../../src/components/roster/orderRosterMembers.ts'
import {
  createRosterCharacter,
} from '../../fixtures/createRosterCharacter.ts'

test('places formation members first while preserving both group orders', () => {
  const roster = [
    createRosterCharacter('reserve-a'),
    createRosterCharacter('assigned-a'),
    createRosterCharacter('reserve-b'),
    createRosterCharacter('assigned-b'),
  ]

  const orderedRoster = orderRosterMembersByFormation(
    roster,
    new Set(['assigned-a', 'assigned-b']),
  )

  assert.deepEqual(
    orderedRoster.map(({ id }) => id),
    ['assigned-a', 'assigned-b', 'reserve-a', 'reserve-b'],
  )
  assert.deepEqual(
    roster.map(({ id }) => id),
    ['reserve-a', 'assigned-a', 'reserve-b', 'assigned-b'],
  )
})
