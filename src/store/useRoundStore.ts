import {
  CHARACTER_GENERATION_CONFIG,
} from '../configs/character/characterGenerationConfig.ts'
import {
  FORMATION_CONFIG,
} from '../configs/combat/formationConfig.ts'
import {
  RECRUITMENT_CONFIG,
} from '../configs/recruitment/recruitmentConfig.ts'
import {
  LEVEL_CONTENT,
} from '../configs/levels/levelContent.ts'
import {
  createRoundStore,
} from './createRoundStore.ts'
import {
  createStoreAvoidingPreviousSideStageSelection,
} from './levels/createStoreAvoidingPreviousSideStageSelection.ts'

export {
  createRoundStore,
} from './createRoundStore.ts'
export type {
  RoundStoreDependencies,
  RoundStoreState,
} from './createRoundStore.ts'

function createBrowserRoundStore() {
  return createRoundStore({
    characterGenerationConfig: CHARACTER_GENERATION_CONFIG,
    formationConfig: FORMATION_CONFIG,
    recruitmentConfig: RECRUITMENT_CONFIG,
    randomSource: Math.random,
    characterIdFactory: () => globalThis.crypto.randomUUID(),
  })
}

const browserSelectionStorage =
  typeof globalThis.sessionStorage === 'undefined'
    ? null
    : globalThis.sessionStorage

export const useRoundStore =
  createStoreAvoidingPreviousSideStageSelection({
    createStore: createBrowserRoundStore,
    maximumAttempts:
      LEVEL_CONTENT.rules.browserSelectionMaximumAttempts,
    storage: browserSelectionStorage,
    storageKey: LEVEL_CONTENT.rules.browserSelectionStorageKey,
  })
