import type {
  CharacterGenerationConfig,
} from '../../configs/character/characterGenerationConfig.ts'
import type {
  RecruitmentConfig,
} from '../../configs/recruitment/recruitmentConfig.ts'
import {
  generateCharacter,
} from '../character/generateCharacter.ts'
import type {
  CharacterIdFactory,
  RandomSource,
} from '../character/characterTypes.ts'
import type {
  RecruitmentBatch,
} from './recruitmentTypes.ts'

export interface GenerateRecruitmentBatchOptions {
  readonly characterGenerationConfig: CharacterGenerationConfig
  readonly recruitmentConfig: RecruitmentConfig
  readonly randomSource: RandomSource
  readonly characterIdFactory: CharacterIdFactory
}

export function generateRecruitmentBatch({
  characterGenerationConfig,
  recruitmentConfig,
  randomSource,
  characterIdFactory,
}: GenerateRecruitmentBatchOptions): RecruitmentBatch {
  if (
    !Number.isInteger(recruitmentConfig.candidatesPerBatch)
    || recruitmentConfig.candidatesPerBatch <= 0
  ) {
    throw new Error(
      'Cannot generate recruitment batch: candidate count must be a positive integer',
    )
  }

  const candidates = Array.from(
    {
      length: recruitmentConfig.candidatesPerBatch,
    },
    () => generateCharacter({
      config: characterGenerationConfig,
      randomSource,
      characterIdFactory,
    }),
  )

  return {
    candidates,
  }
}
