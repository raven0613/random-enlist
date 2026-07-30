import type {
  SaveDocument,
  SaveRepair,
  SaveValidationIssue,
} from '../../service/save/saveTypes.ts'
import type {
  SaveStorage,
} from '../../service/save/storage/saveStorage.ts'
import type {
  SaveValidationDependencies,
} from '../../service/save/validation/saveValidationTypes.ts'
import type {
  RoundStoreState,
} from '../createRoundStore.ts'

export interface RoundStoreAccess {
  readonly getState: () => RoundStoreState
  readonly setState: (state: Partial<RoundStoreState>) => void
  readonly subscribe: (
    listener: (
      state: RoundStoreState,
      previousState: RoundStoreState,
    ) => void,
  ) => () => void
}

export type SaveControllerSnapshot =
  | {
      readonly status: 'loading'
    }
  | {
      readonly status: 'ready'
      readonly saveId: string
      readonly repairs: readonly SaveRepair[]
    }
  | {
      readonly status: 'recovery'
      readonly issues: readonly SaveValidationIssue[]
      readonly canRecoverPrevious: boolean
    }
  | {
      readonly status: 'error'
      readonly message: string
    }

export type SaveOperationResult =
  | {
      readonly ok: true
      readonly warnings?: readonly {
        readonly code: string
        readonly message: string
      }[]
    }
  | {
      readonly ok: false
      readonly message: string
      readonly issues?: readonly SaveValidationIssue[]
    }

export interface RoundSaveControllerOptions {
  readonly cancelScheduled: (handle: unknown) => void
  readonly createFreshSaveData: () => {
    readonly champion: RoundStoreState['champion']
    readonly currentRound: SaveDocument['currentRound']
  }
  readonly gameVersion: string
  readonly now: () => number
  readonly saveIdFactory: () => string
  readonly schedule: (callback: () => void) => unknown
  readonly storage: SaveStorage
  readonly store: RoundStoreAccess
  readonly validationDependencies: SaveValidationDependencies
}
