import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CHAMPION_CONFIG,
} from '../../../src/configs/champion/championConfig.ts'
import {
  LEVEL_CONTENT,
} from '../../../src/configs/levels/levelContent.ts'
import {
  createSaveDocument,
} from '../../../src/service/save/createSaveDocument.ts'
import {
  validateSaveDocument,
} from '../../../src/service/save/validation/validateSaveDocument.ts'
import {
  createRoundSaveData,
  createRoundStoreHydrationData,
} from '../../../src/store/save/roundSaveData.ts'
import {
  createTestRoundStore,
} from '../../store/roundStoreTestFactory.ts'
import {
  SAVE_VALIDATION_DEPENDENCIES,
} from './saveDocumentTestFactory.ts'

function createActiveExpeditionSave() {
  const store = createTestRoundStore(() => 0.25)
  const stage = store.getState().roundMap.sideStages[0]
  assert.ok(stage)
  store.getState().selectStage(stage.id)
  store.getState().startSelectedStage()
  const pendingLootMoney =
    LEVEL_CONTENT.expeditionRewards.nodeLootMoney.low.combat
    + LEVEL_CONTENT.expeditionRewards.nodeLootMoney.low.event
  store.setState({
    activeExpedition: {
      ...store.getState().activeExpedition!,
      pendingLootMoney,
    },
  })

  return {
    pendingLootMoney,
    document: createSaveDocument({
      champion: store.getState().champion,
      championConfig: CHAMPION_CONFIG,
      createdAtEpochMilliseconds: 1,
      currentRound: createRoundSaveData(store.getState()),
      gameVersion: 'test',
      revision: 0,
      saveId: 'pending-loot-save',
      savedAtEpochMilliseconds: 1,
    }),
  }
}

test('round-trips pending expedition money in schema five', () => {
  const { document, pendingLootMoney } = createActiveExpeditionSave()

  assert.equal(document.schemaVersion, 5)
  assert.equal(
    document.currentRound.activeExpedition?.pendingLootMoney,
    pendingLootMoney,
  )

  const validation = validateSaveDocument(
    document,
    SAVE_VALIDATION_DEPENDENCIES,
  )
  assert.equal(validation.ok, true)

  if (!validation.ok) {
    return
  }

  const hydration = createRoundStoreHydrationData({
    champion: validation.document.champion,
    currentRound: validation.document.currentRound,
    dependencies: SAVE_VALIDATION_DEPENDENCIES,
  })
  assert.equal(
    hydration.activeExpedition?.pendingLootMoney,
    pendingLootMoney,
  )
})

test('migrates a schema four expedition with zero pending loot authority', () => {
  const { document } = createActiveExpeditionSave()
  const legacyDocument = JSON.parse(JSON.stringify(document)) as {
    schemaVersion: number
    currentRound: {
      activeExpedition: Record<string, unknown> | null
    }
  }
  legacyDocument.schemaVersion = 4
  assert.ok(legacyDocument.currentRound.activeExpedition)
  delete legacyDocument.currentRound.activeExpedition.pendingLootMoney

  const validation = validateSaveDocument(
    legacyDocument,
    SAVE_VALIDATION_DEPENDENCIES,
  )
  assert.equal(validation.ok, true)

  if (!validation.ok) {
    return
  }

  assert.equal(
    validation.document.currentRound.activeExpedition
      ?.pendingLootMoney,
    0,
  )
  assert.ok(validation.repairs.some(
    ({ path, source }) =>
      path === 'currentRound.activeExpedition.pendingLootMoney'
      && source === 'migration',
  ))
})

test('repairs a missing schema five pending loot field to zero', () => {
  const { document } = createActiveExpeditionSave()
  const incompleteDocument = JSON.parse(JSON.stringify(document)) as {
    currentRound: {
      activeExpedition: Record<string, unknown> | null
    }
  }
  assert.ok(incompleteDocument.currentRound.activeExpedition)
  delete incompleteDocument.currentRound
    .activeExpedition.pendingLootMoney

  const validation = validateSaveDocument(
    incompleteDocument,
    SAVE_VALIDATION_DEPENDENCIES,
  )
  assert.equal(validation.ok, true)

  if (!validation.ok) {
    return
  }

  assert.equal(
    validation.document.currentRound.activeExpedition
      ?.pendingLootMoney,
    0,
  )
})

test('rejects an invalid pending loot financial authority', () => {
  const { document } = createActiveExpeditionSave()
  const invalidDocument = JSON.parse(JSON.stringify(document)) as {
    currentRound: {
      activeExpedition: Record<string, unknown> | null
    }
  }
  assert.ok(invalidDocument.currentRound.activeExpedition)
  invalidDocument.currentRound.activeExpedition.pendingLootMoney = -1

  const validation = validateSaveDocument(
    invalidDocument,
    SAVE_VALIDATION_DEPENDENCIES,
  )
  assert.equal(validation.ok, false)

  if (validation.ok) {
    return
  }

  assert.ok(validation.issues.some(
    ({ path }) =>
      path === 'currentRound.activeExpedition.pendingLootMoney',
  ))
})
