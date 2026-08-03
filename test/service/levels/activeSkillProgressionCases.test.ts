import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createActiveSkillProgressionCases,
} from '../../../src/service/levels/balance/activeSkillProgressionCases.ts'

test('creates every adjacent and cumulative active-skill growth comparison', () => {
  const cases = createActiveSkillProgressionCases()
  const ids = cases.map(({ id }) => id)

  assert.equal(cases.length, 24)
  assert.equal(new Set(ids).size, cases.length)
  assert.deepEqual(
    cases.filter(({ span }) => span === 'adjacent').map(({ id }) => id),
    [
      'shared:1>2',
      'shared:2>3',
      'shared:3>4',
      'A:4>5',
      'A:5>6',
      'A:6>7',
      'A:7>8',
      'B:4>5',
      'B:5>6',
      'B:6>7',
      'B:7>8',
      'C:4>5',
      'C:5>6',
      'C:6>7',
      'C:7>8',
    ],
  )
  assert.deepEqual(
    cases.filter(({ span }) => span === 'cumulative').map(({ id }) => id),
    [
      'A:1>5',
      'A:5>8',
      'A:1>8',
      'B:1>5',
      'B:5>8',
      'B:1>8',
      'C:1>5',
      'C:5>8',
      'C:1>8',
    ],
  )
})

test('uses an unbranched earlier level whenever the route has not split yet', () => {
  const cases = createActiveSkillProgressionCases()

  for (const comparison of cases) {
    assert.equal(
      comparison.earlierBranch,
      comparison.earlierLevel < 5 ? null : comparison.branch,
    )
    assert.equal(
      comparison.laterBranch,
      comparison.laterLevel < 5 ? null : comparison.branch,
    )
  }
})
