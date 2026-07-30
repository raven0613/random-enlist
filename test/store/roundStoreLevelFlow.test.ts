import assert from 'node:assert/strict'
import test from 'node:test'
import {
  FORMATION_CONFIG,
} from '../../src/configs/combat/formationConfig.ts'
import {
  createRosterCharacter,
} from '../fixtures/createRosterCharacter.ts'
import {
  createTestRoundStore,
} from './roundStoreTestFactory.ts'

function prepareFormation(
  store: ReturnType<typeof createTestRoundStore>,
): void {
  const roster = Array.from(
    {
      length: FORMATION_CONFIG.maxPlayerFormationSize,
    },
    (_, index) => createRosterCharacter(`level-member-${index + 1}`),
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

function completeStage(
  store: ReturnType<typeof createTestRoundStore>,
  stageId: string,
): void {
  assert.deepEqual(store.getState().selectStage(stageId), {
    ok: true,
  })
  assert.deepEqual(store.getState().startSelectedStage(), {
    ok: true,
  })

  while (store.getState().activeExpedition) {
    const state = store.getState()
    const expedition = state.activeExpedition
    assert.ok(expedition)
    const stage = [
      ...state.roundMap.sideStages,
      state.roundMap.finalStage,
    ].find(({ id }) => id === expedition.stageId)
    assert.ok(stage)

    if (expedition.pendingRewardOptionIds.length > 0) {
      const abilityId = expedition.pendingRewardOptionIds[0]
      assert.ok(abilityId)
      assert.deepEqual(
        state.chooseExpeditionAbility(abilityId),
        {
          ok: true,
        },
      )
      continue
    }

    if (expedition.currentNodeId === null) {
      const nextNodeId = expedition.availableNodeIds[0]
      assert.ok(nextNodeId)
      assert.deepEqual(
        state.selectActiveExpeditionNode(nextNodeId),
        {
          ok: true,
        },
      )
      continue
    }

    const node = stage.nodes.find(
      ({ id }) => id === expedition.currentNodeId,
    )
    assert.ok(node)

    if (node.type === 'event' || node.type === 'treasure') {
      assert.deepEqual(state.resolveCurrentNonCombatNode(), {
        ok: true,
      })
      continue
    }

    assert.deepEqual(state.startCurrentLevelBattle(), {
      ok: true,
    })
    store.getState().finishBattle('player_victory')
    assert.deepEqual(
      store.getState().settleCurrentLevelBattle(),
      {
        ok: true,
      },
    )
  }
}

test('creates a complete six-stage map as part of initial round state', () => {
  const store = createTestRoundStore(() => 0.25)
  const state = store.getState()

  assert.equal(
    state.roundMap.sideStages.length,
    state.levelRules.sideStageCount,
  )
  assert.equal(state.completedStageIds.length, 0)
  assert.equal(state.isFinalStageUnlocked, false)
  assert.equal(state.isFinalMissionCompleted, false)
})

test('starts the selected stage and builds battle from its fixed node encounter', () => {
  const store = createTestRoundStore(() => 0.25)
  prepareFormation(store)
  const stage = store.getState().roundMap.sideStages[0]

  assert.ok(stage)
  assert.deepEqual(store.getState().selectStage(stage.id), {
    ok: true,
  })
  assert.deepEqual(store.getState().startSelectedStage(), {
    ok: true,
  })

  let expedition = store.getState().activeExpedition
  assert.ok(expedition)

  while (expedition) {
    const currentNode = stage.nodes.find(
      ({ id }) => id === expedition?.currentNodeId,
    )

    if (
      currentNode?.type === 'combat'
      || currentNode?.type === 'elite'
      || currentNode?.type === 'boss'
    ) {
      break
    }

    store.getState().resolveCurrentNonCombatNode()
    expedition = store.getState().activeExpedition

    if (expedition?.currentNodeId === null) {
      const nextNodeId = expedition.availableNodeIds[0]
      assert.ok(nextNodeId)
      store.getState().selectActiveExpeditionNode(nextNodeId)
      expedition = store.getState().activeExpedition
    }
  }

  const currentNode = stage.nodes.find(
    ({ id }) => id === expedition?.currentNodeId,
  )

  assert.ok(
    currentNode?.type === 'combat'
    || currentNode?.type === 'elite'
    || currentNode?.type === 'boss',
  )
  assert.deepEqual(store.getState().startCurrentLevelBattle(), {
    ok: true,
  })
  const battleSession = store.getState().battleSession

  assert.equal(battleSession?.kind, 'encounter')
  assert.equal(
    battleSession?.kind === 'encounter'
      ? battleSession.stageId
      : null,
    stage.id,
  )
})

test('keeps the current expedition until a switch or abandon confirmation is accepted', () => {
  const store = createTestRoundStore(() => 0.25)
  const currentStage = store.getState().roundMap.sideStages[0]
  const destinationStage = store.getState().roundMap.sideStages[1]
  assert.ok(currentStage)
  assert.ok(destinationStage)

  store.getState().selectStage(currentStage.id)
  assert.deepEqual(store.getState().startSelectedStage(), {
    ok: true,
  })
  const currentExpedition = store.getState().activeExpedition
  assert.ok(currentExpedition)

  store.getState().selectStage(destinationStage.id)
  assert.deepEqual(store.getState().startSelectedStage(), {
    ok: true,
  })
  assert.equal(store.getState().activeExpedition, currentExpedition)
  assert.deepEqual(
    store.getState().pendingExpeditionExitConfirmation,
    {
      kind: 'switch',
      destinationStageId: destinationStage.id,
    },
  )

  store.getState().cancelExpeditionExit()
  assert.equal(store.getState().activeExpedition, currentExpedition)
  assert.equal(
    store.getState().pendingExpeditionExitConfirmation,
    null,
  )

  store.getState().abandonActiveExpedition()
  assert.equal(store.getState().activeExpedition, currentExpedition)
  assert.deepEqual(
    store.getState().pendingExpeditionExitConfirmation,
    {
      kind: 'abandon',
    },
  )

  assert.deepEqual(store.getState().confirmExpeditionExit(), {
    ok: true,
  })
  assert.equal(store.getState().activeExpedition, null)
  assert.equal(
    store.getState().pendingExpeditionExitConfirmation,
    null,
  )
})

test('starts the selected destination atomically after confirming an expedition switch', () => {
  const store = createTestRoundStore(() => 0.25)
  const currentStage = store.getState().roundMap.sideStages[0]
  const destinationStage = store.getState().roundMap.sideStages[1]
  assert.ok(currentStage)
  assert.ok(destinationStage)

  store.getState().selectStage(currentStage.id)
  store.getState().startSelectedStage()
  store.getState().selectStage(destinationStage.id)
  store.getState().startSelectedStage()

  assert.deepEqual(store.getState().confirmExpeditionExit(), {
    ok: true,
  })
  assert.equal(
    store.getState().activeExpedition?.stageId,
    destinationStage.id,
  )
  assert.equal(
    store.getState().pendingExpeditionExitConfirmation,
    null,
  )
})

test('offers only the generated three choices after a non-boss victory', () => {
  const store = createTestRoundStore(() => 0.25)
  prepareFormation(store)
  const stage = store.getState().roundMap.sideStages[0]

  assert.ok(stage)
  store.getState().selectStage(stage.id)
  store.getState().startSelectedStage()

  while (true) {
    const expedition = store.getState().activeExpedition
    assert.ok(expedition)
    const currentNode = stage.nodes.find(
      ({ id }) => id === expedition.currentNodeId,
    )
    assert.ok(currentNode)

    if (currentNode.type === 'combat' || currentNode.type === 'elite') {
      store.getState().startCurrentLevelBattle()
      store.getState().finishBattle('player_victory')
      store.getState().settleCurrentLevelBattle()
      break
    }

    store.getState().resolveCurrentNonCombatNode()

    const updatedExpedition = store.getState().activeExpedition
    assert.ok(updatedExpedition)

    if (updatedExpedition.currentNodeId === null) {
      const nextNodeId = updatedExpedition.availableNodeIds[0]
      assert.ok(nextNodeId)
      store.getState().selectActiveExpeditionNode(nextNodeId)
    }
  }

  const pendingChoices =
    store.getState().activeExpedition?.pendingRewardOptionIds ?? []

  assert.equal(
    pendingChoices.length,
    store.getState().levelRules.rewardChoiceCount,
  )

  const selectedAbilityId = pendingChoices[0]
  assert.ok(selectedAbilityId)
  assert.deepEqual(
    store.getState().chooseExpeditionAbility(selectedAbilityId),
    {
      ok: true,
    },
  )
  assert.ok(
    store.getState().activeExpedition?.abilityIds.includes(
      selectedAbilityId,
    ),
  )
})

test('unlocks the final stage after the configured boss count and then opens the arena', () => {
  const store = createTestRoundStore(() => 0.25)
  prepareFormation(store)
  const sideStages = store.getState().roundMap.sideStages.slice(
    0,
    store.getState().levelRules.finalStageUnlockBossCount,
  )
  const moneyBeforeStages = store.getState().money

  for (const stage of sideStages) {
    completeStage(store, stage.id)
  }

  assert.equal(store.getState().isFinalStageUnlocked, true)
  assert.equal(
    store.getState().completedStageIds.length,
    store.getState().levelRules.finalStageUnlockBossCount,
  )
  assert.equal(
    store.getState().money,
    moneyBeforeStages
      + sideStages.reduce(
        (total, stage) => total + stage.completionMoney,
        0,
      ),
  )

  const moneyBeforeReplay = store.getState().money
  const replayStage = sideStages[0]
  assert.ok(replayStage)
  completeStage(store, replayStage.id)
  assert.equal(store.getState().money, moneyBeforeReplay)

  completeStage(store, store.getState().roundMap.finalStage.id)

  assert.equal(store.getState().isFinalMissionCompleted, true)
  assert.deepEqual(store.getState().startChampionChallenge(), {
    ok: true,
  })
})
