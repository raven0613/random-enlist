import assert from 'node:assert/strict'
import test from 'node:test'
import { CHARACTER_GENERATION_CONFIG } from '../../src/configs/character/characterGenerationConfig.ts'
import { CHAMPION_CONFIG, CHAMPION_CONFIG_VERSIONS } from '../../src/configs/champion/championConfig.ts'
import { BATTLE_CONFIG } from '../../src/configs/combat/battleConfig.ts'
import { FORMATION_CONFIG } from '../../src/configs/combat/formationConfig.ts'
import { MONSTERS } from '../../src/configs/combat/monsters.ts'
import { FUSION_CONFIG } from '../../src/configs/fusion/fusionConfig.ts'
import {
  LEVEL_CONTENT,
  LEVEL_CONTENT_VERSIONS,
} from '../../src/configs/levels/levelContent.ts'
import {
  RECRUITMENT_CONFIG,
} from '../../src/configs/recruitment/recruitmentConfig.ts'
import type {
  SaveDocument,
} from '../../src/service/save/saveTypes.ts'
import type { ChampionSnapshot } from '../../src/service/champion/championTypes.ts'
import type {
  SaveRevisionToken,
  SaveStorage,
} from '../../src/service/save/storage/saveStorage.ts'
import {
  RoundSaveController,
} from '../../src/store/save/RoundSaveController.ts'
import {
  createRoundSaveData,
} from '../../src/store/save/roundSaveData.ts'
import {
  createTestRoundStore,
} from './roundStoreTestFactory.ts'

function getMemoryRevision(
  value: unknown,
): SaveRevisionToken | null {
  if (
    typeof value !== 'object'
    || value === null
    || Array.isArray(value)
  ) {
    return null
  }

  const record = value as Record<string, unknown>

  return typeof record.saveId === 'string'
    && typeof record.revision === 'number'
    && Number.isSafeInteger(record.revision)
    ? {
        saveId: record.saveId,
        revision: record.revision,
      }
    : null
}

class MemorySaveStorage implements SaveStorage {
  public active: unknown | null
  public previous: unknown | null = null
  public quarantine: unknown | null = null
  public readonly commits: SaveDocument[] = []
  public readonly resets: SaveDocument[] = []
  public forceResetConflict = false

  public constructor(active: unknown | null = null) {
    this.active = active
  }

  public async loadActive() {
    return this.active
  }

  public async loadPrevious() {
    return this.previous
  }

  public async loadQuarantine() {
    return this.quarantine
  }

  public async commit(
    document: SaveDocument,
    expected: SaveRevisionToken | null,
  ) {
    const actual = getMemoryRevision(this.active)

    if (
      actual?.saveId !== expected?.saveId
      || actual?.revision !== expected?.revision
    ) {
      return {
        ok: false as const,
        reason: 'revision_conflict' as const,
      }
    }

    this.previous = this.active
    this.active = document
    this.commits.push(document)

    return {
      ok: true as const,
    }
  }

  public async recoverPrevious() {
    if (this.previous === null) {
      return false
    }

    this.quarantine = this.active
    this.active = this.previous
    return true
  }

  public async replaceInvalidActive(
    document: SaveDocument,
    expected: SaveRevisionToken | null,
  ) {
    const actual = getMemoryRevision(this.active)

    if (
      actual?.saveId !== expected?.saveId
      || actual?.revision !== expected?.revision
    ) {
      return {
        ok: false as const,
        reason: 'revision_conflict' as const,
      }
    }

    this.quarantine = this.active
    this.active = document
    this.commits.push(document)

    return {
      ok: true as const,
    }
  }

  public async resetAllRecords(
    document: SaveDocument,
    expected: SaveRevisionToken | null,
  ) {
    const actual = getMemoryRevision(this.active)

    if (
      this.forceResetConflict
      || actual?.saveId !== expected?.saveId
      || actual?.revision !== expected?.revision
    ) {
      return {
        ok: false as const,
        reason: 'revision_conflict' as const,
      }
    }

    this.active = document
    this.previous = null
    this.quarantine = null
    this.resets.push(document)

    return {
      ok: true as const,
    }
  }
}

const VALIDATION_DEPENDENCIES = {
  characterGenerationConfig: CHARACTER_GENERATION_CONFIG,
  battleConfig: BATTLE_CONFIG,
  championConfig: CHAMPION_CONFIG,
  championConfigVersions: CHAMPION_CONFIG_VERSIONS,
  formationConfig: FORMATION_CONFIG,
  fusionConfig: FUSION_CONFIG,
  levelContent: LEVEL_CONTENT,
  levelContentVersions: LEVEL_CONTENT_VERSIONS,
  monsters: MONSTERS,
  recruitmentConfig: RECRUITMENT_CONFIG,
}

function createController(
  storage: MemorySaveStorage,
  scheduled: Array<() => void> = [],
  saveIdFactory: () => string = () => 'save-test',
  createFreshSaveData: () => {
    readonly champion: ChampionSnapshot
    readonly currentRound: SaveDocument['currentRound']
  } = () => {
    const freshStore = createTestRoundStore()

    return {
      champion: freshStore.getState().champion,
      currentRound: createRoundSaveData(
        freshStore.getState(),
      ),
    }
  },
) {
  const store = createTestRoundStore()
  const controller = new RoundSaveController({
    createFreshSaveData,
    gameVersion: 'test',
    now: () => 1_000,
    saveIdFactory,
    schedule: (callback) => {
      scheduled.push(callback)
      return callback
    },
    cancelScheduled: () => undefined,
    storage,
    store,
    validationDependencies: VALIDATION_DEPENDENCIES,
  })

  return {
    controller,
    store,
  }
}

test('creates the first active save before becoming ready', async () => {
  const storage = new MemorySaveStorage()
  const { controller } = createController(storage)

  await controller.initialize()

  assert.equal(controller.getSnapshot().status, 'ready')
  assert.equal(storage.commits.length, 1)
  assert.equal(storage.commits[0]?.revision, 0)
})

test('loads a valid active save into the round store', async () => {
  const sourceStorage = new MemorySaveStorage()
  const source = createController(sourceStorage)
  await source.controller.initialize()
  const nextChampionCandidate = {
    ...source.store.getState().champion,
    id: 'saved-next-champion',
    name: '讀檔後的下輪候選',
  }

  source.store.setState({
    nextChampionCandidate,
  })
  source.store.getState().advanceRoundTime(3)
  await source.controller.flush()

  const saved = sourceStorage.active
  const storage = new MemorySaveStorage(saved)
  const target = createController(storage)
  await target.controller.initialize()

  assert.equal(
    target.store.getState().roundElapsedSeconds,
    3,
  )
  assert.deepEqual(
    target.store.getState().nextChampionCandidate,
    nextChampionCandidate,
  )
  assert.equal(target.controller.getSnapshot().status, 'ready')
  assert.equal(storage.quarantine, null)
})

test('repairs missing active fields and quarantines the source', async () => {
  const incomplete = { schemaVersion: 1, currentRound: {} }
  const storage = new MemorySaveStorage(incomplete)
  const { controller } = createController(storage)

  await controller.initialize()

  const snapshot = controller.getSnapshot()

  assert.equal(snapshot.status, 'ready')
  assert.equal(storage.commits.length, 1)
  assert.equal(storage.quarantine, incomplete)
  assert.notEqual(storage.active, incomplete)

  if (snapshot.status !== 'ready') {
    throw new Error('Expected repaired save to be ready')
  }

  assert.ok(snapshot.repairs.length > 0)
})

test('recovers a validated previous save and quarantines the invalid active data', async () => {
  const sourceStorage = new MemorySaveStorage()
  const source = createController(sourceStorage)
  await source.controller.initialize()
  const valid = sourceStorage.active
  const invalid = { schemaVersion: 999 }
  const storage = new MemorySaveStorage(invalid)
  storage.previous = valid
  const { controller } = createController(storage)
  await controller.initialize()

  const recoverySnapshot = controller.getSnapshot()
  assert.equal(recoverySnapshot.status, 'recovery')

  if (recoverySnapshot.status !== 'recovery') {
    throw new Error('Expected recovery mode')
  }

  assert.equal(recoverySnapshot.canRecoverPrevious, true)
  assert.deepEqual(await controller.recoverPrevious(), {
    ok: true,
  })
  assert.equal(controller.getSnapshot().status, 'ready')
  assert.equal(storage.quarantine, invalid)
})

test('imports over an invalid active save without replacing the legal previous backup', async () => {
  const sourceStorage = new MemorySaveStorage()
  const source = createController(sourceStorage)
  await source.controller.initialize()
  const transferCode = await source.controller.exportCurrent()
  const legalPrevious = sourceStorage.active
  const invalid = { schemaVersion: 999 }
  const storage = new MemorySaveStorage(invalid)
  storage.previous = legalPrevious
  const target = createController(storage)
  await target.controller.initialize()

  assert.deepEqual(
    await target.controller.importCode(transferCode),
    {
      ok: true,
    },
  )
  assert.equal(storage.previous, legalPrevious)
  assert.equal(storage.quarantine, invalid)
  assert.equal(target.controller.getSnapshot().status, 'ready')
})

test('coalesces frequent state changes into one scheduled save', async () => {
  const scheduled: Array<() => void> = []
  const storage = new MemorySaveStorage()
  const { controller, store } = createController(
    storage,
    scheduled,
  )
  await controller.initialize()
  storage.commits.length = 0

  store.getState().advanceRoundTime(1)
  store.getState().advanceRoundTime(1)

  assert.equal(scheduled.length, 1)
  scheduled[0]?.()
  await controller.waitForIdle()

  assert.equal(storage.commits.length, 1)
  assert.equal(storage.commits[0]?.revision, 1)
})

test('resets every save copy and hydrates a fresh round zero save', async () => {
  const storage = new MemorySaveStorage()
  const saveIds = ['save-before-reset', 'save-after-reset']
  let freshSaveDataCallCount = 0
  const freshStore = createTestRoundStore(() => 0.75)
  const freshSaveData = {
    champion: freshStore.getState().champion,
    currentRound: createRoundSaveData(
      freshStore.getState(),
    ),
  }
  const { controller, store } = createController(
    storage,
    [],
    () => {
      const saveId = saveIds.shift()

      if (saveId === undefined) {
        throw new Error('Unexpected save ID request')
      }

      return saveId
    },
    () => {
      freshSaveDataCallCount += 1
      return freshSaveData
    },
  )
  await controller.initialize()
  store.getState().advanceRoundTime(4)
  store.setState({
    champion: {
      ...store.getState().champion,
      roundsDefended: 9,
    },
  })
  storage.quarantine = {
    stale: true,
  }

  assert.deepEqual(
    await controller.resetAllRecords(),
    {
      ok: true,
    },
  )

  const active = storage.active as SaveDocument
  assert.equal(freshSaveDataCallCount, 1)
  assert.equal(storage.resets.length, 1)
  assert.equal(storage.previous, null)
  assert.equal(storage.quarantine, null)
  assert.equal(active.saveId, 'save-after-reset')
  assert.equal(active.revision, 0)
  assert.equal(active.currentRound.roundSequence, 0)
  assert.equal(
    active.currentRound.money,
    RECRUITMENT_CONFIG.initialMoney,
  )
  assert.equal(store.getState().roundElapsedSeconds, 0)
  assert.equal(
    store.getState().champion.roundsDefended,
    freshSaveData.champion.roundsDefended,
  )
  assert.deepEqual(
    createRoundSaveData(store.getState()).roundMap,
    freshSaveData.currentRound.roundMap,
  )

  const snapshot = controller.getSnapshot()
  assert.equal(snapshot.status, 'ready')

  if (snapshot.status !== 'ready') {
    throw new Error('Expected ready save after reset')
  }

  assert.equal(snapshot.saveId, 'save-after-reset')
})

test('keeps the current save and store unchanged when reset conflicts', async () => {
  const storage = new MemorySaveStorage()
  const { controller, store } = createController(storage)
  await controller.initialize()
  store.getState().advanceRoundTime(3)
  await controller.flush()
  storage.quarantine = {
    preserved: true,
  }
  const activeBeforeReset = storage.active
  const previousBeforeReset = storage.previous
  const quarantineBeforeReset = storage.quarantine
  const elapsedBeforeReset = store.getState().roundElapsedSeconds
  storage.forceResetConflict = true

  const result = await controller.resetAllRecords()

  assert.equal(result.ok, false)

  if (result.ok) {
    throw new Error('Expected reset conflict')
  }

  assert.match(result.message, /another tab/i)
  assert.equal(storage.active, activeBeforeReset)
  assert.equal(storage.previous, previousBeforeReset)
  assert.equal(storage.quarantine, quarantineBeforeReset)
  assert.equal(
    store.getState().roundElapsedSeconds,
    elapsedBeforeReset,
  )
  assert.equal(controller.getSnapshot().status, 'ready')
})

test('can delete an invalid active save from recovery mode', async () => {
  const invalid = { schemaVersion: 999 }
  const storage = new MemorySaveStorage(invalid)
  storage.previous = {
    stale: true,
  }
  storage.quarantine = {
    stale: true,
  }
  const { controller } = createController(
    storage,
    [],
    () => 'fresh-recovery-save',
  )
  await controller.initialize()

  assert.equal(controller.getSnapshot().status, 'recovery')
  assert.deepEqual(
    await controller.resetAllRecords(),
    {
      ok: true,
    },
  )

  const active = storage.active as SaveDocument
  assert.equal(active.saveId, 'fresh-recovery-save')
  assert.equal(active.revision, 0)
  assert.equal(storage.previous, null)
  assert.equal(storage.quarantine, null)
  assert.equal(controller.getSnapshot().status, 'ready')
})
