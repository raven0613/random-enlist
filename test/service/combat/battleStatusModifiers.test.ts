import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  StatusInstance,
} from '../../../src/service/combat/statuses/statusTypes.ts'
import {
  getStatusAttributeMultiplier,
} from '../../../src/service/combat/statuses/statusQueries.ts'

function createModifier(
  id: string,
  layer: string,
  ratio: number,
  operation: 'additive' | 'multiplicative' | 'highest'
    = 'additive',
): StatusInstance {
  return {
    id,
    statusId: id,
    sourceId: 'source',
    targetId: 'target',
    tags: ['buff'],
    remainingSeconds: 5,
    stacks: 1,
    maximumStacks: 1,
    stackingGroup: id,
    stackingScope: 'per_source_target',
    stackingPolicy: 'independent',
    sourceDeathPolicy: 'persist',
    transferCount: 0,
    targetDefeatHandled: false,
    snapshot: {
      sourceAttackPower: 10,
      sourceDefensePower: 10,
      sourceHealingPower: 10,
      skillContext: null,
    },
    payload: {
      type: 'attribute_modifier',
      attribute: 'attack',
      layer,
      operation,
      ratio,
    },
    nextPeriodicTickSeconds: null,
    remainingShield: null,
  }
}

test('attribute modifiers add within a layer and multiply between layers', () => {
  const statuses = [
    createModifier('attack-a', 'base_attack', 0.15),
    createModifier('attack-b', 'base_attack', 0.2),
    createModifier('conditional', 'conditional', 0.3),
  ]

  assert.ok(
    Math.abs(
      getStatusAttributeMultiplier(statuses, 'attack')
      - (1 + 0.15 + 0.2) * (1 + 0.3)
    ) <= Number.EPSILON,
  )
})

test('negative ratios use the same layer rules for debuffs', () => {
  const statuses = [
    createModifier('buff', 'base_attack', 0.2),
    createModifier('debuff', 'base_attack', -0.1),
  ]

  assert.ok(
    Math.abs(
      getStatusAttributeMultiplier(statuses, 'attack') - 1.1
    ) <= Number.EPSILON,
  )
})

test('multiplicative operation compounds values in one layer', () => {
  const statuses = [
    createModifier(
      'first',
      'multiplicative',
      0.2,
      'multiplicative',
    ),
    createModifier(
      'second',
      'multiplicative',
      -0.1,
      'multiplicative',
    ),
  ]

  assert.equal(
    getStatusAttributeMultiplier(statuses, 'attack'),
    1.2 * 0.9,
  )
})
