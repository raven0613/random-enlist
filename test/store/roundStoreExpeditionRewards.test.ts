import assert from 'node:assert/strict'
import test from 'node:test'
import {
  FORMATION_CONFIG,
} from '../../src/configs/combat/formationConfig.ts'
import {
  LEVEL_CONTENT,
} from '../../src/configs/levels/levelContent.ts'
import type {
  GeneratedLevelNode,
  GeneratedStage,
} from '../../src/service/levels/levelTypes.ts'
import {
  getExpeditionNodeLootMoney,
} from '../../src/service/levels/expeditionRewards.ts'
import {
  createRosterCharacter,
} from '../fixtures/createRosterCharacter.ts'
import {
  createTestRoundStore,
} from './roundStoreTestFactory.ts'

type TestStore = ReturnType<typeof createTestRoundStore>

function prepareFormation(store: TestStore): void {
  const roster = Array.from(
    { length: FORMATION_CONFIG.maxPlayerFormationSize },
    (_, index) => createRosterCharacter(`loot-member-${index}`),
  )

  store.setState({
    roster,
    currentFormation: {
      ...store.getState().currentFormation,
      slots: store.getState().currentFormation.slots.map(
        (slot, index) => ({
          ...slot,
          characterId: roster[index]?.id ?? null,
        }),
      ),
    },
  })
}

function startStage(store: TestStore, stage: GeneratedStage): void {
  assert.deepEqual(store.getState().selectStage(stage.id), {
    ok: true,
  })
  assert.deepEqual(store.getState().startSelectedStage(), {
    ok: true,
  })
}

function getCurrentNode(
  store: TestStore,
  stage: GeneratedStage,
): GeneratedLevelNode {
  const expedition = store.getState().activeExpedition
  assert.ok(expedition)
  const node = stage.nodes.find(
    ({ id }) => id === expedition.currentNodeId,
  )
  assert.ok(node)
  return node
}

function getNodeLoot(
  stage: GeneratedStage,
  node: GeneratedLevelNode,
): number {
  return getExpeditionNodeLootMoney({
    difficulty: stage.difficulty,
    nodeType: node.type,
    rewards: LEVEL_CONTENT.expeditionRewards,
  })
}

function winCurrentBattle(store: TestStore): void {
  assert.deepEqual(store.getState().startCurrentLevelBattle(), {
    ok: true,
  })
  store.getState().finishBattle('player_victory')
  assert.deepEqual(store.getState().settleCurrentLevelBattle(), {
    ok: true,
  })
}

function choosePendingAbility(store: TestStore): void {
  const abilityId = store.getState().activeExpedition
    ?.pendingRewardOptionIds[0]
  assert.ok(abilityId)
  assert.deepEqual(
    store.getState().chooseExpeditionAbility(abilityId),
    { ok: true },
  )
}

test('moves passed node income into pending loot without changing the wallet', () => {
  const store = createTestRoundStore(() => 0.25)
  prepareFormation(store)
  const stage = store.getState().roundMap.sideStages[0]
  assert.ok(stage)
  startStage(store, stage)
  const firstNode = getCurrentNode(store, stage)
  const moneyBeforeVictory = store.getState().money

  winCurrentBattle(store)

  assert.equal(store.getState().money, moneyBeforeVictory)
  assert.equal(
    store.getState().activeExpedition?.pendingLootMoney,
    getNodeLoot(stage, firstNode),
  )
  assert.deepEqual(store.getState().latestExpeditionSettlement, {
    kind: 'node_victory',
    nodeLootMoney: getNodeLoot(stage, firstNode),
    pendingLootMoney: getNodeLoot(stage, firstNode),
  })

  choosePendingAbility(store)
  const eventNodeId = store.getState().activeExpedition
    ?.availableNodeIds.find((nodeId) =>
      stage.nodes.find(({ id }) => id === nodeId)?.type === 'event'
    )
  assert.ok(eventNodeId)
  store.getState().selectActiveExpeditionNode(eventNodeId)
  const eventNode = getCurrentNode(store, stage)
  store.getState().resolveCurrentNonCombatNode()

  assert.equal(store.getState().money, moneyBeforeVictory)
  assert.equal(
    store.getState().activeExpedition?.pendingLootMoney,
    getNodeLoot(stage, firstNode) + getNodeLoot(stage, eventNode),
  )
})

test('salvages only prior pending loot when the current node is lost', () => {
  const store = createTestRoundStore(() => 0.25)
  prepareFormation(store)
  const stage = store.getState().roundMap.sideStages[0]
  assert.ok(stage)
  startStage(store, stage)
  const firstNode = getCurrentNode(store, stage)
  winCurrentBattle(store)
  choosePendingAbility(store)
  const pendingBeforeDefeat = getNodeLoot(stage, firstNode)
  const nextNodeId = store.getState().activeExpedition
    ?.availableNodeIds.find((nodeId) =>
      stage.nodes.find(({ id }) => id === nodeId)?.type === 'elite'
    )
  assert.ok(nextNodeId)
  store.getState().selectActiveExpeditionNode(nextNodeId)
  const moneyBeforeDefeat = store.getState().money
  const auditedBeforeDefeat =
    store.getState().economyAudit.stageRewardIncome

  store.getState().startCurrentLevelBattle()
  store.getState().finishBattle('player_defeat')
  assert.deepEqual(store.getState().settleCurrentLevelBattle(), {
    ok: true,
  })

  const salvagedMoney = Math.floor(
    pendingBeforeDefeat
    * LEVEL_CONTENT.expeditionRewards.defeatSalvageRate,
  )
  assert.equal(store.getState().activeExpedition, null)
  assert.deepEqual(store.getState().latestExpeditionSettlement, {
    kind: 'defeat',
    pendingLootMoney: pendingBeforeDefeat,
    salvageRate: LEVEL_CONTENT.expeditionRewards.defeatSalvageRate,
    returnedMoney: salvagedMoney,
    lostMoney: pendingBeforeDefeat - salvagedMoney,
  })
  assert.equal(
    store.getState().money,
    moneyBeforeDefeat + salvagedMoney,
  )
  assert.equal(
    store.getState().economyAudit.stageRewardIncome,
    auditedBeforeDefeat + salvagedMoney,
  )
  const moneyAfterDefeat = store.getState().money
  assert.deepEqual(store.getState().settleCurrentLevelBattle(), {
    ok: false,
    reason: 'battle_unavailable',
  })
  assert.equal(store.getState().money, moneyAfterDefeat)
})

function completeStageAndGetPendingLoot(
  store: TestStore,
  stage: GeneratedStage,
): number {
  startStage(store, stage)
  let expectedPendingLoot = 0

  while (store.getState().activeExpedition) {
    const expedition = store.getState().activeExpedition
    assert.ok(expedition)

    if (expedition.pendingRewardOptionIds.length > 0) {
      choosePendingAbility(store)
      continue
    }

    if (expedition.currentNodeId === null) {
      const nextNodeId = expedition.availableNodeIds[0]
      assert.ok(nextNodeId)
      store.getState().selectActiveExpeditionNode(nextNodeId)
      continue
    }

    const node = getCurrentNode(store, stage)

    if (node.type === 'event' || node.type === 'treasure') {
      expectedPendingLoot += getNodeLoot(stage, node)
      store.getState().resolveCurrentNonCombatNode()
      continue
    }

    if (node.type !== 'boss') {
      expectedPendingLoot += getNodeLoot(stage, node)
    }

    winCurrentBattle(store)
  }

  return expectedPendingLoot
}

test('boss victory banks pending loot and keeps the existing first-completion reward', () => {
  const store = createTestRoundStore(() => 0.25)
  prepareFormation(store)
  const stage = store.getState().roundMap.sideStages[0]
  assert.ok(stage)
  const moneyBeforeFirstRun = store.getState().money
  const firstRunLoot = completeStageAndGetPendingLoot(store, stage)

  assert.equal(
    store.getState().money,
    moneyBeforeFirstRun + firstRunLoot + stage.completionMoney,
  )
  assert.deepEqual(store.getState().latestExpeditionSettlement, {
    kind: 'boss_victory',
    pendingLootMoney: firstRunLoot,
    returnedMoney: firstRunLoot,
    completionMoney: stage.completionMoney,
  })

  const moneyBeforeReplay = store.getState().money
  const replayLoot = completeStageAndGetPendingLoot(store, stage)

  assert.equal(
    store.getState().money,
    moneyBeforeReplay + replayLoot,
  )
  const moneyAfterReplay = store.getState().money
  assert.deepEqual(store.getState().settleCurrentLevelBattle(), {
    ok: false,
    reason: 'battle_unavailable',
  })
  assert.equal(store.getState().money, moneyAfterReplay)
  store.getState().dismissExpeditionSettlement()
  assert.equal(store.getState().latestExpeditionSettlement, null)
})

test('abandoning or switching discards pending loot without a salvage payout', () => {
  const store = createTestRoundStore(() => 0.25)
  const currentStage = store.getState().roundMap.sideStages[0]
  const destinationStage = store.getState().roundMap.sideStages[1]
  assert.ok(currentStage)
  assert.ok(destinationStage)
  startStage(store, currentStage)
  const pendingLootMoney =
    LEVEL_CONTENT.expeditionRewards.nodeLootMoney.low.combat
  store.setState({
    activeExpedition: {
      ...store.getState().activeExpedition!,
      pendingLootMoney,
    },
  })
  const moneyBeforeSwitch = store.getState().money

  store.getState().selectStage(destinationStage.id)
  store.getState().startSelectedStage()
  store.getState().confirmExpeditionExit()

  assert.equal(store.getState().money, moneyBeforeSwitch)
  assert.equal(
    store.getState().activeExpedition?.pendingLootMoney,
    0,
  )

  store.setState({
    activeExpedition: {
      ...store.getState().activeExpedition!,
      pendingLootMoney,
    },
  })
  store.getState().abandonActiveExpedition()
  store.getState().confirmExpeditionExit()

  assert.equal(store.getState().activeExpedition, null)
  assert.equal(store.getState().money, moneyBeforeSwitch)
})
