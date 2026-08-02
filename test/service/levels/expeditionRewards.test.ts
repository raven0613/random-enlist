import assert from 'node:assert/strict'
import test from 'node:test'
import {
  LEVEL_CONTENT,
} from '../../../src/configs/levels/levelContent.ts'
import {
  calculateDefeatSalvageMoney,
  getExpeditionNodeLootMoney,
} from '../../../src/service/levels/expeditionRewards.ts'

test('reads every non-boss node reward from the expedition reward config', () => {
  const nodeTypes = [
    'combat',
    'elite',
    'event',
    'treasure',
  ] as const

  for (const difficulty of LEVEL_CONTENT.rules.difficultyOrder) {
    for (const nodeType of nodeTypes) {
      assert.equal(
        getExpeditionNodeLootMoney({
          difficulty,
          nodeType,
          rewards: LEVEL_CONTENT.expeditionRewards,
        }),
        LEVEL_CONTENT.expeditionRewards
          .nodeLootMoney[difficulty][nodeType],
      )
    }
  }

  assert.equal(
    getExpeditionNodeLootMoney({
      difficulty: 'final',
      nodeType: 'boss',
      rewards: LEVEL_CONTENT.expeditionRewards,
    }),
    0,
  )
})

test('floors only the pending expedition money on defeat', () => {
  const pendingLootMoney =
    LEVEL_CONTENT.expeditionRewards.nodeLootMoney.low.combat
    + LEVEL_CONTENT.expeditionRewards.nodeLootMoney.low.event
    + 1

  assert.equal(
    calculateDefeatSalvageMoney({
      pendingLootMoney,
      salvageRate:
        LEVEL_CONTENT.expeditionRewards.defeatSalvageRate,
    }),
    Math.floor(
      pendingLootMoney
      * LEVEL_CONTENT.expeditionRewards.defeatSalvageRate,
    ),
  )
})
