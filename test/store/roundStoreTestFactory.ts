import {
  CHARACTER_GENERATION_CONFIG,
} from '../../src/configs/character/characterGenerationConfig.ts'
import {
  FORMATION_CONFIG,
} from '../../src/configs/combat/formationConfig.ts'
import {
  RECRUITMENT_CONFIG,
} from '../../src/configs/recruitment/recruitmentConfig.ts'
import {
  createRoundStore,
} from '../../src/store/useRoundStore.ts'

export function createSequentialIdFactory(): () => string {
  let nextIdentifier = 1

  return () => {
    const identifier = `candidate-${nextIdentifier}`
    nextIdentifier += 1
    return identifier
  }
}

export function createTestRoundStore(
  randomSource: () => number = () => 0,
) {
  return createRoundStore({
    characterGenerationConfig: CHARACTER_GENERATION_CONFIG,
    formationConfig: FORMATION_CONFIG,
    recruitmentConfig: RECRUITMENT_CONFIG,
    randomSource,
    characterIdFactory: createSequentialIdFactory(),
  })
}
