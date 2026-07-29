import type {
  SaveDocumentV2,
} from '../saveTypes.ts'
import type {
  SaveRevisionToken,
  SaveStorage,
  SaveStorageCommitResult,
} from './saveStorage.ts'

const DATABASE_NAME = 'random-enlist'
const DATABASE_VERSION = 1
const DOCUMENT_STORE_NAME = 'saveDocuments'
const ACTIVE_KEY = 'active'
const PREVIOUS_KEY = 'previous'
const QUARANTINE_KEY = 'quarantine'

interface StoredSaveDocument {
  readonly key: string
  readonly document: unknown
}

function getRevisionToken(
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

  if (
    typeof record.saveId !== 'string'
    || typeof record.revision !== 'number'
    || !Number.isSafeInteger(record.revision)
  ) {
    return null
  }

  return {
    saveId: record.saveId,
    revision: record.revision,
  }
}

function revisionMatches(
  actual: SaveRevisionToken | null,
  expected: SaveRevisionToken | null,
): boolean {
  if (actual === null || expected === null) {
    return actual === expected
  }

  return actual.saveId === expected.saveId
    && actual.revision === expected.revision
}

function createRequestPromise<T>(
  request: IDBRequest<T>,
  operation: string,
): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result)
    }
    request.onerror = () => {
      reject(new Error(
        `IndexedDB ${operation} failed: ${request.error?.message ?? 'unknown error'}`,
      ))
    }
  })
}

export class IndexedDbSaveStorage implements SaveStorage {
  readonly #databasePromise: Promise<IDBDatabase>

  public constructor(
    indexedDbFactory: IDBFactory = globalThis.indexedDB,
  ) {
    this.#databasePromise = new Promise((resolve, reject) => {
      const request = indexedDbFactory.open(
        DATABASE_NAME,
        DATABASE_VERSION,
      )

      request.onupgradeneeded = () => {
        const database = request.result

        if (
          !database.objectStoreNames.contains(DOCUMENT_STORE_NAME)
        ) {
          database.createObjectStore(DOCUMENT_STORE_NAME, {
            keyPath: 'key',
          })
        }
      }
      request.onsuccess = () => {
        const database = request.result
        database.onversionchange = () => {
          database.close()
        }
        resolve(database)
      }
      request.onerror = () => {
        reject(new Error(
          `Unable to open save database: ${request.error?.message ?? 'unknown error'}`,
        ))
      }
      request.onblocked = () => {
        reject(new Error(
          'Unable to upgrade save database while another tab keeps an old connection open',
        ))
      }
    })
  }

  async #loadDocument(key: string): Promise<unknown | null> {
    const database = await this.#databasePromise
    const transaction = database.transaction(
      DOCUMENT_STORE_NAME,
      'readonly',
    )
    const store = transaction.objectStore(DOCUMENT_STORE_NAME)
    const stored = await createRequestPromise(
      store.get(key) as IDBRequest<StoredSaveDocument | undefined>,
      `read ${key}`,
    )

    return stored?.document ?? null
  }

  public loadActive(): Promise<unknown | null> {
    return this.#loadDocument(ACTIVE_KEY)
  }

  public loadPrevious(): Promise<unknown | null> {
    return this.#loadDocument(PREVIOUS_KEY)
  }

  public loadQuarantine(): Promise<unknown | null> {
    return this.#loadDocument(QUARANTINE_KEY)
  }

  public async commit(
    document: SaveDocumentV2,
    expectedRevision: SaveRevisionToken | null,
  ): Promise<SaveStorageCommitResult> {
    const database = await this.#databasePromise

    return new Promise((resolve, reject) => {
      const transaction = database.transaction(
        DOCUMENT_STORE_NAME,
        'readwrite',
      )
      const store = transaction.objectStore(DOCUMENT_STORE_NAME)
      const activeRequest = store.get(
        ACTIVE_KEY,
      ) as IDBRequest<StoredSaveDocument | undefined>
      let result: SaveStorageCommitResult = {
        ok: true,
      }

      activeRequest.onsuccess = () => {
        const currentDocument =
          activeRequest.result?.document ?? null
        const currentRevision = getRevisionToken(currentDocument)

        if (
          !revisionMatches(currentRevision, expectedRevision)
        ) {
          result = {
            ok: false,
            reason: 'revision_conflict',
          }
          return
        }

        if (currentDocument !== null) {
          store.put({
            key: PREVIOUS_KEY,
            document: currentDocument,
          } satisfies StoredSaveDocument)
        }

        store.put({
          key: ACTIVE_KEY,
          document,
        } satisfies StoredSaveDocument)
      }
      activeRequest.onerror = () => {
        reject(new Error(
          `Unable to read active save before commit: ${activeRequest.error?.message ?? 'unknown error'}`,
        ))
      }
      transaction.oncomplete = () => {
        resolve(result)
      }
      transaction.onerror = () => {
        reject(new Error(
          `Unable to commit save document: ${transaction.error?.message ?? 'unknown error'}`,
        ))
      }
      transaction.onabort = () => {
        reject(new Error(
          `Save document transaction was aborted: ${transaction.error?.message ?? 'unknown error'}`,
        ))
      }
    })
  }

  public async replaceInvalidActive(
    document: SaveDocumentV2,
    expectedRevision: SaveRevisionToken | null,
  ): Promise<SaveStorageCommitResult> {
    const database = await this.#databasePromise

    return new Promise((resolve, reject) => {
      const transaction = database.transaction(
        DOCUMENT_STORE_NAME,
        'readwrite',
      )
      const store = transaction.objectStore(DOCUMENT_STORE_NAME)
      const activeRequest = store.get(
        ACTIVE_KEY,
      ) as IDBRequest<StoredSaveDocument | undefined>
      let result: SaveStorageCommitResult = {
        ok: true,
      }

      activeRequest.onsuccess = () => {
        const activeDocument =
          activeRequest.result?.document ?? null

        if (
          !revisionMatches(
            getRevisionToken(activeDocument),
            expectedRevision,
          )
        ) {
          result = {
            ok: false,
            reason: 'revision_conflict',
          }
          return
        }

        if (activeDocument !== null) {
          store.put({
            key: QUARANTINE_KEY,
            document: activeDocument,
          } satisfies StoredSaveDocument)
        }
        store.put({
          key: ACTIVE_KEY,
          document,
        } satisfies StoredSaveDocument)
      }
      transaction.oncomplete = () => {
        resolve(result)
      }
      transaction.onerror = () => {
        reject(new Error(
          `Unable to replace invalid save: ${transaction.error?.message ?? 'unknown error'}`,
        ))
      }
      transaction.onabort = () => {
        reject(new Error(
          `Invalid save replacement was aborted: ${transaction.error?.message ?? 'unknown error'}`,
        ))
      }
    })
  }

  public async resetAllRecords(
    document: SaveDocumentV2,
    expectedRevision: SaveRevisionToken | null,
  ): Promise<SaveStorageCommitResult> {
    const database = await this.#databasePromise

    return new Promise((resolve, reject) => {
      const transaction = database.transaction(
        DOCUMENT_STORE_NAME,
        'readwrite',
      )
      const store = transaction.objectStore(DOCUMENT_STORE_NAME)
      const activeRequest = store.get(
        ACTIVE_KEY,
      ) as IDBRequest<StoredSaveDocument | undefined>
      let result: SaveStorageCommitResult = {
        ok: true,
      }

      activeRequest.onsuccess = () => {
        const activeDocument =
          activeRequest.result?.document ?? null

        if (
          !revisionMatches(
            getRevisionToken(activeDocument),
            expectedRevision,
          )
        ) {
          result = {
            ok: false,
            reason: 'revision_conflict',
          }
          return
        }

        store.clear()
        store.put({
          key: ACTIVE_KEY,
          document,
        } satisfies StoredSaveDocument)
      }
      activeRequest.onerror = () => {
        reject(new Error(
          `Unable to read active save before reset: ${activeRequest.error?.message ?? 'unknown error'}`,
        ))
      }
      transaction.oncomplete = () => {
        resolve(result)
      }
      transaction.onerror = () => {
        reject(new Error(
          `Unable to reset all save records: ${transaction.error?.message ?? 'unknown error'}`,
        ))
      }
      transaction.onabort = () => {
        reject(new Error(
          `Reset save transaction was aborted: ${transaction.error?.message ?? 'unknown error'}`,
        ))
      }
    })
  }

  public async recoverPrevious(): Promise<boolean> {
    const database = await this.#databasePromise

    return new Promise((resolve, reject) => {
      const transaction = database.transaction(
        DOCUMENT_STORE_NAME,
        'readwrite',
      )
      const store = transaction.objectStore(DOCUMENT_STORE_NAME)
      const activeRequest = store.get(
        ACTIVE_KEY,
      ) as IDBRequest<StoredSaveDocument | undefined>
      const previousRequest = store.get(
        PREVIOUS_KEY,
      ) as IDBRequest<StoredSaveDocument | undefined>
      let didRecover = false

      const recoverWhenReady = () => {
        if (
          activeRequest.readyState !== 'done'
          || previousRequest.readyState !== 'done'
        ) {
          return
        }

        const previousDocument =
          previousRequest.result?.document

        if (previousDocument === undefined) {
          return
        }

        const activeDocument = activeRequest.result?.document

        if (activeDocument !== undefined) {
          store.put({
            key: QUARANTINE_KEY,
            document: activeDocument,
          } satisfies StoredSaveDocument)
        }

        store.put({
          key: ACTIVE_KEY,
          document: previousDocument,
        } satisfies StoredSaveDocument)
        didRecover = true
      }

      activeRequest.onsuccess = recoverWhenReady
      previousRequest.onsuccess = recoverWhenReady
      transaction.oncomplete = () => {
        resolve(didRecover)
      }
      transaction.onerror = () => {
        reject(new Error(
          `Unable to recover previous save: ${transaction.error?.message ?? 'unknown error'}`,
        ))
      }
      transaction.onabort = () => {
        reject(new Error(
          `Previous save recovery was aborted: ${transaction.error?.message ?? 'unknown error'}`,
        ))
      }
    })
  }
}
