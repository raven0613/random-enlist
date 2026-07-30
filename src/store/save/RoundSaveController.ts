import {
  createSaveDocument,
} from '../../service/save/createSaveDocument.ts'
import {
  decodeSaveExport,
  encodeSaveExport,
} from '../../service/save/codec/saveExportCodec.ts'
import type {
  SaveDocument,
  SaveRepair,
} from '../../service/save/saveTypes.ts'
import {
  validateSaveDocument,
} from '../../service/save/validation/validateSaveDocument.ts'
import {
  createRoundSaveData,
  createRoundStoreHydrationData,
} from './roundSaveData.ts'
import {
  createRevisionToken,
  getErrorMessage,
  readRevisionToken,
} from './saveControllerHelpers.ts'
import type {
  RoundSaveControllerOptions,
  SaveControllerSnapshot,
  SaveOperationResult,
} from './roundSaveControllerTypes.ts'
import {
  resetAllSaveRecords,
} from './resetAllSaveRecords.ts'
import {
  loadValidatedSave,
} from './loadValidatedSave.ts'
export type { SaveControllerSnapshot, SaveOperationResult } from './roundSaveControllerTypes.ts'
export class RoundSaveController {
  readonly #options: RoundSaveControllerOptions
  readonly #listeners = new Set<() => void>()
  #snapshot: SaveControllerSnapshot = {
    status: 'loading',
  }
  #document: SaveDocument | null = null
  #invalidActive: unknown | null = null
  #initializePromise: Promise<void> | null = null
  #unsubscribeStore: (() => void) | null = null
  #scheduledHandle: unknown | null = null
  #dirty = false
  #writePromise: Promise<void> = Promise.resolve()
  #resetPromise: Promise<SaveOperationResult> | null = null

  public constructor(options: RoundSaveControllerOptions) {
    this.#options = options
  }
  public getSnapshot = (): SaveControllerSnapshot =>
    this.#snapshot

  public subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener)

    return () => {
      this.#listeners.delete(listener)
    }
  }

  #publish(snapshot: SaveControllerSnapshot): void {
    this.#snapshot = snapshot
    this.#listeners.forEach((listener) => {
      listener()
    })
  }

  #publishReady(
    document: SaveDocument,
    repairs: readonly SaveRepair[] = [],
  ): void {
    this.#publish({
      status: 'ready',
      saveId: document.saveId,
      repairs,
    })
  }

  #hydrate(document: SaveDocument): void {
    this.#options.store.setState(
      createRoundStoreHydrationData({
        champion: document.champion,
        currentRound: document.currentRound,
        dependencies: this.#options.validationDependencies,
      }),
    )
    this.#document = document
    this.#invalidActive = null
  }

  #startAutosave(): void {
    this.#unsubscribeStore?.()
    this.#unsubscribeStore = this.#options.store.subscribe(
      () => {
        this.#dirty = true

        if (this.#scheduledHandle !== null) {
          return
        }

        this.#scheduledHandle = this.#options.schedule(() => {
          this.#scheduledHandle = null
          void this.flush()
        })
      },
    )
  }

  async #loadExisting(input: unknown): Promise<boolean> {
    const result = await loadValidatedSave({
      input,
      now: this.#options.now,
      storage: this.#options.storage,
      validationDependencies:
        this.#options.validationDependencies,
    })

    if (!result.ok) {
      this.#invalidActive = input
      this.#publish({
        status: 'recovery',
        issues: result.issues,
        canRecoverPrevious: result.canRecoverPrevious,
      })
      return false
    }

    this.#hydrate(result.document)
    this.#dirty = false
    this.#startAutosave()
    this.#publishReady(result.document, result.repairs)
    return true
  }

  async #initialize(): Promise<void> {
    try {
      const active = await this.#options.storage.loadActive()

      if (active !== null) {
        await this.#loadExisting(active)
        return
      }

      const now = this.#options.now()
      const document = createSaveDocument({
        champion: this.#options.store.getState().champion,
        championConfig: this.#options.validationDependencies.championConfig,
        createdAtEpochMilliseconds: now,
        currentRound: createRoundSaveData(this.#options.store.getState()),
        gameVersion: this.#options.gameVersion,
        revision: 0,
        saveId: this.#options.saveIdFactory(),
        savedAtEpochMilliseconds: now,
      })
      const result = await this.#options.storage.commit(
        document,
        null,
      )

      if (!result.ok) {
        throw new Error(
          'Another tab created the active save at the same time',
        )
      }

      this.#document = document
      this.#startAutosave()
      this.#publishReady(document)
    } catch (error: unknown) {
      this.#publish({
        status: 'error',
        message: getErrorMessage(error),
      })
    }
  }

  public initialize(): Promise<void> {
    this.#initializePromise ??= this.#initialize()

    return this.#initializePromise
  }

  public async flush(): Promise<void> {
    if (this.#scheduledHandle !== null) {
      this.#options.cancelScheduled(this.#scheduledHandle)
      this.#scheduledHandle = null
    }

    if (!this.#dirty) {
      await this.#writePromise
      return
    }

    this.#dirty = false

    this.#writePromise = this.#writePromise.then(async () => {
      const previousDocument = this.#document

      if (
        previousDocument === null
        || this.#snapshot.status !== 'ready'
      ) {
        return
      }

      const nextDocument = createSaveDocument({
        champion: this.#options.store.getState().champion,
        championConfig: this.#options.validationDependencies.championConfig,
        createdAtEpochMilliseconds:
          previousDocument.createdAtEpochMilliseconds,
        currentRound: createRoundSaveData(this.#options.store.getState()),
        gameVersion: this.#options.gameVersion,
        revision: previousDocument.revision + 1,
        saveId: previousDocument.saveId,
        savedAtEpochMilliseconds: this.#options.now(),
      })
      const result = await this.#options.storage.commit(
        nextDocument,
        createRevisionToken(previousDocument),
      )

      if (!result.ok) {
        throw new Error(
          'Save revision conflict; another tab changed this save',
        )
      }

      this.#document = nextDocument
    }).catch((error: unknown) => {
      this.#dirty = true
      this.#unsubscribeStore?.()
      this.#unsubscribeStore = null
      this.#publish({
        status: 'error',
        message: getErrorMessage(error),
      })
    })

    await this.#writePromise
  }

  public waitForIdle(): Promise<void> {
    return this.#writePromise
  }

  public async retry(): Promise<SaveOperationResult> {
    if (this.#document === null) {
      this.#initializePromise = null
      this.#publish({
        status: 'loading',
      })
      await this.initialize()
    } else {
      this.#publishReady(this.#document)
      this.#startAutosave()
      await this.flush()
    }

    return this.#snapshot.status === 'ready'
      ? { ok: true }
      : {
          ok: false,
          message:
            this.#snapshot.status === 'error'
              ? this.#snapshot.message
              : 'Save retry did not complete',
        }
  }

  public async exportCurrent(): Promise<string> {
    await this.flush()

    if (this.#document === null) {
      throw new Error('No validated save is available to export')
    }

    if (this.#snapshot.status === 'ready') {
      return encodeSaveExport(this.#document)
    }

    return encodeSaveExport(createSaveDocument({
      champion: this.#options.store.getState().champion,
      championConfig: this.#options.validationDependencies.championConfig,
      createdAtEpochMilliseconds:
        this.#document.createdAtEpochMilliseconds,
      currentRound: createRoundSaveData(this.#options.store.getState()),
      gameVersion: this.#options.gameVersion,
      revision: this.#document.revision + 1,
      saveId: this.#document.saveId,
      savedAtEpochMilliseconds: this.#options.now(),
    }))
  }

  public async exportInvalidActive(): Promise<string> {
    if (this.#invalidActive === null) {
      throw new Error('No invalid active save is available')
    }

    return encodeSaveExport(this.#invalidActive)
  }

  public async importCode(
    exportCode: string,
  ): Promise<SaveOperationResult> {
    const decoded = await decodeSaveExport(exportCode.trim())

    if (!decoded.ok) {
      return {
        ok: false,
        message: decoded.message,
      }
    }

    const validation = validateSaveDocument(
      decoded.value,
      this.#options.validationDependencies,
    )

    if (!validation.ok) {
      return {
        ok: false,
        message: 'Imported save did not pass validation',
        issues: validation.issues,
      }
    }

    try {
      await this.flush()

      if (
        this.#snapshot.status === 'error'
        && this.#document !== null
      ) {
        return {
          ok: false,
          message:
            'Import stopped because the current save could not be flushed safely',
        }
      }

      const expected = this.#document === null
        ? readRevisionToken(this.#invalidActive)
        : createRevisionToken(this.#document)
      const imported = {
        ...validation.document,
        revision: validation.document.revision + 1,
        savedAtEpochMilliseconds: this.#options.now(),
      }
      const result = this.#invalidActive === null
        ? await this.#options.storage.commit(
            imported,
            expected,
          )
        : await this.#options.storage.replaceInvalidActive(
            imported,
            expected,
          )

      if (!result.ok) {
        return {
          ok: false,
          message:
            'Import stopped because the active save changed in another tab',
        }
      }

      this.#hydrate(imported)
      this.#dirty = false
      this.#startAutosave()
      this.#publishReady(imported, validation.repairs)

      return decoded.warnings.length === 0
        ? { ok: true }
        : {
            ok: true,
            warnings: decoded.warnings,
          }
    } catch (error: unknown) {
      return {
        ok: false,
        message: getErrorMessage(error),
      }
    }
  }

  public async recoverPrevious(): Promise<SaveOperationResult> {
    try {
      const recovered = await this.#options.storage.recoverPrevious()

      if (!recovered) {
        return {
          ok: false,
          message: 'No previous save is available',
        }
      }

      const active = await this.#options.storage.loadActive()

      if (active === null || !await this.#loadExisting(active)) {
        return {
          ok: false,
          message: 'The previous save also failed validation',
        }
      }

      return {
        ok: true,
      }
    } catch (error: unknown) {
      return {
        ok: false,
        message: getErrorMessage(error),
      }
    }
  }

  async #performResetAllRecords(): Promise<SaveOperationResult> {
    const wasReady = this.#snapshot.status === 'ready'

    if (
      !wasReady
      && this.#snapshot.status !== 'recovery'
    ) {
      return {
        ok: false,
        message:
          'All records can only be reset after save loading has completed',
      }
    }

    try {
      this.#unsubscribeStore?.()
      this.#unsubscribeStore = null

      if (this.#scheduledHandle !== null) {
        this.#options.cancelScheduled(this.#scheduledHandle)
        this.#scheduledHandle = null
      }

      this.#dirty = false
      await this.#writePromise

      const expectedRevision = this.#document === null
        ? readRevisionToken(this.#invalidActive)
        : createRevisionToken(this.#document)
      const result = await resetAllSaveRecords({
        championConfig: this.#options.validationDependencies.championConfig,
        createFreshSaveData:
          this.#options.createFreshSaveData,
        expectedRevision,
        gameVersion: this.#options.gameVersion,
        now: this.#options.now,
        saveIdFactory: this.#options.saveIdFactory,
        storage: this.#options.storage,
      })

      if (!result.ok) {
        if (wasReady && result.reason === 'storage_error') {
          this.#startAutosave()
        }

        return {
          ok: false,
          message: result.message,
        }
      }

      this.#hydrate(result.document)
      this.#dirty = false
      this.#startAutosave()
      this.#publishReady(result.document)

      return {
        ok: true,
      }
    } catch (error: unknown) {
      if (wasReady) {
        this.#startAutosave()
      }

      return {
        ok: false,
        message: getErrorMessage(error),
      }
    }
  }

  public resetAllRecords(): Promise<SaveOperationResult> {
    this.#resetPromise ??=
      this.#performResetAllRecords().finally(() => {
        this.#resetPromise = null
      })

    return this.#resetPromise
  }
}
