interface SideStageSelectionStore {
  readonly getState: () => {
    readonly roundMap: {
      readonly sideStages: readonly {
        readonly blueprintId: string
      }[]
    }
  }
}

interface SelectionStorage {
  readonly getItem: (key: string) => string | null
  readonly setItem: (key: string, value: string) => void
}

export function getSideStageSelectionSignature(
  store: SideStageSelectionStore,
): string {
  return store
    .getState()
    .roundMap
    .sideStages
    .map(({ blueprintId }) => blueprintId)
    .join('|')
}

export function createStoreAvoidingPreviousSideStageSelection<
  TStore extends SideStageSelectionStore,
>({
  createStore,
  maximumAttempts,
  storage,
  storageKey,
}: {
  readonly createStore: () => TStore
  readonly maximumAttempts: number
  readonly storage: SelectionStorage | null
  readonly storageKey: string
}): TStore {
  if (storage === null) {
    return createStore()
  }

  let previousSignature: string | null

  try {
    previousSignature = storage.getItem(storageKey)
  } catch {
    return createStore()
  }

  for (
    let attempt = 0;
    attempt < maximumAttempts;
    attempt += 1
  ) {
    const store = createStore()
    const signature = getSideStageSelectionSignature(store)

    if (
      previousSignature !== null
      && signature === previousSignature
    ) {
      continue
    }

    try {
      storage.setItem(storageKey, signature)
    } catch {
      return store
    }

    return store
  }

  throw new Error(
    `Unable to generate a side-stage selection different from ${previousSignature} after ${maximumAttempts} attempts`,
  )
}
