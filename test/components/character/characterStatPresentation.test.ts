import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getCharacterStatPresentation,
} from '../../../src/components/character/characterStatPresentation.ts'
import type {
  CharacterStats,
} from '../../../src/service/character/characterTypes.ts'

test('presents the four random character stats without movement speed', () => {
  const stats: CharacterStats = {
    health: 112,
    attack: 13,
    defense: 7,
    attacksPerSecond: 0.95,
    movementSpeed: 100,
  }

  const presentation = getCharacterStatPresentation(stats)

  assert.deepEqual(presentation, [
    {
      id: 'health',
      label: '生命',
      value: '112',
    },
    {
      id: 'attack',
      label: '攻擊',
      value: '13',
    },
    {
      id: 'defense',
      label: '防禦',
      value: '7',
    },
    {
      id: 'attacksPerSecond',
      label: '攻速',
      value: '0.95/秒',
    },
  ])
})
