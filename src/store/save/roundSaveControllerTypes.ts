import type {
  RecruitmentConfig,
} from '../../configs/recruitment/recruitmentConfig.ts'
import type {
  LevelRulesConfig,
} from '../../service/levels/levelTypes.ts'
import type {
  SaveDocumentV2,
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
    }
  | {
      readonly ok: false
      readonly message: string
      readonly issues?: readonly SaveValidationIssue[]
    }

export interface RoundSaveControllerOptions {
  readonly cancelScheduled: (handle: unknown) => void
  readonly createFreshSaveData: () => {
    readonly champion: SaveDocumentV2['champion']
    readonly currentRound: SaveDocumentV2['currentRound']
  }
  readonly gameVersion: string
  readonly levelRules: LevelRulesConfig
  readonly now: () => number
  readonly recruitmentConfig: RecruitmentConfig
  readonly saveIdFactory: () => string
  readonly schedule: (callback: () => void) => unknown
  readonly storage: SaveStorage
  readonly store: RoundStoreAccess
  readonly validationDependencies: SaveValidationDependencies
}
