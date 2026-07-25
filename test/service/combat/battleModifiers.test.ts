import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getAttackModifierMultiplier,
} from '../../../src/service/combat/battle/combatModifiers.ts'
import type {
  CombatModifierEffect,
} from '../../../src/service/combat/battle/combatTypes.ts'

function createModifier(
  id: string,
  layer: string,
  ratio: number,
): CombatModifierEffect {
  return {
    id,
    sourceId: 'source',
    targetId: 'target',
    type: 'attack_ratio',
    layer,
    ratio,
    remainingSeconds: 5,
  }
}

test('attack buffs add within one layer and multiply between different layers', () => {
  const modifiers = [
    createModifier('attack-a', 'base_attack', 0.15),
    createModifier('attack-b', 'base_attack', 0.2),
    createModifier('conditional', 'stunned_target', 0.3),
  ]

  assert.ok(
    Math.abs(
      getAttackModifierMultiplier(modifiers, 'target')
      - (1 + 0.15 + 0.2) * (1 + 0.3)
    ) <= Number.EPSILON,
  )
})

test('attack buffs only affect their own target and remain separate instances', () => {
  const modifiers = [
    createModifier('first', 'base_attack', 0.15),
    {
      ...createModifier('other', 'base_attack', 0.9),
      targetId: 'other-target',
    },
  ]

  assert.equal(
    getAttackModifierMultiplier(modifiers, 'target'),
    1.15,
  )
  assert.equal(modifiers.length, 2)
})

test('negative attack ratios use the same layer rules for debuffs', () => {
  const modifiers = [
    createModifier('buff', 'base_attack', 0.2),
    createModifier('debuff', 'base_attack', -0.1),
  ]

  assert.ok(
    Math.abs(
      getAttackModifierMultiplier(modifiers, 'target') - 1.1
    ) <= Number.EPSILON,
  )
})
