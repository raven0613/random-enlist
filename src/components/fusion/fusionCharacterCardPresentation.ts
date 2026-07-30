import {
  PROFESSIONS,
} from '../../configs/character/professions.ts'
import type {
  CharacterData,
} from '../../service/character/characterTypes.ts'

export function getFusionCharacterCardPresentation(
  character: Pick<CharacterData, 'professionId'>,
) {
  const profession = PROFESSIONS.find(
    ({ id }) => id === character.professionId,
  )

  if (!profession) {
    throw new Error(
      `Cannot render fusion character card: profession config "${character.professionId}" was not found`,
    )
  }

  return {
    duesPerSecond: profession.baseDuesPerSecond,
    profession,
  }
}
