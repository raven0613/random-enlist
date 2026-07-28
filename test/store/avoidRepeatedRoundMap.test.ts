import assert from 'node:assert/strict'
import test from 'node:test'
import {
  LEVEL_RULES,
} from '../../src/configs/levels/levelRules.ts'
import {
  createStoreAvoidingPreviousSideStageSelection,
} from '../../src/store/levels/createStoreAvoidingPreviousSideStageSelection.ts'

function createFakeStore(...blueprintIds: readonly string[]) {
  return {
    getState: () => ({
      roundMap: {
        sideStages: blueprintIds.map((blueprintId) => ({
          blueprintId,
        })),
      },
    }),
  }
}

function createMemoryStorage(initialValue: string | null) {
  let value = initialValue

  return {
    getItem: () => value,
    setItem: (_key: string, nextValue: string) => {
      value = nextValue
    },
    getValue: () => value,
  }
}

test('recreates the browser store until its six-stage signature differs', () => {
  const repeatedStore = createFakeStore(
    'skeleton_forest',
    'goblin_graveyard',
  )
  const differentStore = createFakeStore(
    'skeleton_forest',
    'moss_marsh',
  )
  const storage = createMemoryStorage(
    'skeleton_forest|goblin_graveyard',
  )
  let createCount = 0

  const selectedStore =
    createStoreAvoidingPreviousSideStageSelection({
      createStore: () => {
        createCount += 1
        return createCount === 1
          ? repeatedStore
          : differentStore
      },
      maximumAttempts:
        LEVEL_RULES.browserSelectionMaximumAttempts,
      storage,
      storageKey: LEVEL_RULES.browserSelectionStorageKey,
    })

  assert.equal(selectedStore, differentStore)
  assert.equal(createCount, 2)
  assert.equal(
    storage.getValue(),
    'skeleton_forest|moss_marsh',
  )
})

test('stores the first generated signature when no previous reload exists', () => {
  const firstStore = createFakeStore(
    'skeleton_forest',
    'moss_marsh',
  )
  const storage = createMemoryStorage(null)

  const selectedStore =
    createStoreAvoidingPreviousSideStageSelection({
      createStore: () => firstStore,
      maximumAttempts:
        LEVEL_RULES.browserSelectionMaximumAttempts,
      storage,
      storageKey: LEVEL_RULES.browserSelectionStorageKey,
    })

  assert.equal(selectedStore, firstStore)
  assert.equal(
    storage.getValue(),
    'skeleton_forest|moss_marsh',
  )
})
