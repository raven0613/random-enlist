import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import test from 'node:test'
import {
  createSaveDocument,
} from '../../../src/service/save/createSaveDocument.ts'
import {
  CHAMPION_CONFIG,
} from '../../../src/configs/champion/championConfig.ts'
import {
  validateSaveDocument,
} from '../../../src/service/save/validation/validateSaveDocument.ts'
import {
  createRoundSaveData,
  createRoundStoreHydrationData,
} from '../../../src/store/save/roundSaveData.ts'
import {
  createPopulatedTestRoundStore,
  createSchemaThreeSaveDocument,
  createValidSaveDocument,
  SAVE_VALIDATION_DEPENDENCIES,
} from './saveDocumentTestFactory.ts'

test('schema five saves stable v2 wave and slot identifiers', () => {
  const document = createValidSaveDocument()
  const stage = document.currentRound.roundMap.sideStages[0]

  assert.equal(document.schemaVersion, 5)
  assert.ok(stage)

  if (!stage) {
    return
  }

  assert.deepEqual(
    Object.keys(stage).sort(),
    ['blueprintId', 'encounters', 'routeTemplateId'],
  )

  const encounter = stage.encounters[0]
  assert.ok(encounter)

  if (!encounter) {
    return
  }

  assert.deepEqual(
    Object.keys(encounter).sort(),
    [
      'encounterTemplateId',
      'nodeId',
      'rewardOptionIds',
      'waves',
    ],
  )
  const wave = encounter.waves[0]
  const slot = wave?.slots[0]
  assert.ok(wave)
  assert.ok(slot)
  assert.deepEqual(Object.keys(wave).sort(), ['slots', 'waveId'])
  assert.deepEqual(Object.keys(slot).sort(), ['monsterId', 'slotId'])
})

test('schema five stores the static default champion by identifier', () => {
  const document = createValidSaveDocument()

  assert.deepEqual(
    Object.keys(document.champion).sort(),
    [
      'createdRoundSequence',
      'definitionId',
      'roundsDefended',
      'rulesVersion',
      'source',
    ],
  )
  assert.equal(
    'source' in document.champion
      ? document.champion.source
      : null,
    'default',
  )
  assert.equal(
    Object.prototype.hasOwnProperty.call(
      document.champion,
      'members',
    ),
    false,
  )
})

test('hydrates the same runtime map from compact static identifiers', () => {
  const store = createPopulatedTestRoundStore()
  const originalMap = store.getState().roundMap
  const document = createSaveDocument({
    champion: store.getState().champion,
    championConfig: CHAMPION_CONFIG,
    createdAtEpochMilliseconds: 1,
    currentRound: createRoundSaveData(store.getState()),
    gameVersion: 'test',
    revision: 0,
    saveId: 'compact-map-hydration',
    savedAtEpochMilliseconds: 1,
  })
  const hydration = createRoundStoreHydrationData({
    champion: document.champion,
    currentRound: document.currentRound,
    dependencies: SAVE_VALIDATION_DEPENDENCIES,
  })

  assert.deepEqual(hydration.roundMap, originalMap)
})

test('migrates a schema three expanded map to compact identifiers', () => {
  const result = validateSaveDocument(
    createSchemaThreeSaveDocument(),
    SAVE_VALIDATION_DEPENDENCIES,
  )

  assert.equal(result.ok, true)

  if (!result.ok) {
    return
  }

  assert.equal(result.document.schemaVersion, 5)
  assert.equal(
    JSON.stringify(result.document.currentRound.roundMap)
      .includes('"nodes"'),
    false,
  )
  assert.doesNotThrow(() => {
    createRoundStoreHydrationData({
      champion: result.document.champion,
      currentRound: result.document.currentRound,
      dependencies: SAVE_VALIDATION_DEPENDENCIES,
    })
  })
})

test('repairs missing and unknown compact map identifiers', () => {
  const rawDocument = JSON.parse(
    JSON.stringify(createValidSaveDocument()),
  ) as {
    currentRound: {
      roundMap: {
        sideStages: Array<{
          routeTemplateId?: string
          encounters: Array<{
            encounterTemplateId: string
            waves: Array<{
              slots: Array<{ monsterId: string }>
            }>
          }>
        }>
      }
    }
  }
  const stage = rawDocument.currentRound.roundMap.sideStages[0]
  const encounter = stage?.encounters[0]

  assert.ok(stage)
  assert.ok(encounter)

  if (!stage || !encounter) {
    return
  }

  delete stage.routeTemplateId
  encounter.encounterTemplateId = 'unknown-encounter'
  const slot = encounter.waves[0]?.slots[0]
  assert.ok(slot)

  if (!slot) {
    return
  }

  slot.monsterId = 'unknown-monster'

  const result = validateSaveDocument(
    rawDocument,
    SAVE_VALIDATION_DEPENDENCIES,
  )

  assert.equal(result.ok, true)

  if (!result.ok) {
    return
  }

  assert.ok(
    result.repairs.some(
      ({ path }) => path.endsWith('.routeTemplateId'),
    ),
  )
  assert.ok(
    result.repairs.some(
      ({ path }) => path.endsWith('.encounterTemplateId'),
    ),
  )
  assert.ok(
    result.repairs.some(
      ({ path }) => path.endsWith('.slots[0].monsterId'),
    ),
  )
})

test('compact map is substantially smaller than schema three', () => {
  const compactDocument = createValidSaveDocument()
  const legacyDocument = createSchemaThreeSaveDocument()
  const compactBytes = Buffer.byteLength(
    JSON.stringify(compactDocument),
  )
  const legacyBytes = Buffer.byteLength(
    JSON.stringify(legacyDocument),
  )

  assert.ok(compactBytes < legacyBytes * 0.25)
})
