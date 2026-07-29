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
  createRoundStore,
} from './createRoundStore.ts'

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

export const useRoundStore = createBrowserRoundStore()
