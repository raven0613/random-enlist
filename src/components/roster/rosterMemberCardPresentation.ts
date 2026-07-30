import {
  PROFESSIONS,
} from '../../configs/character/professions.ts'
import type {
  RosterCharacter,
} from '../../service/character/characterTypes.ts'
import {
  getCharacterAbilityDetails,
} from '../character/getCharacterAbilityDetails.ts'
import {
  getCharacterStatPresentation,
} from '../character/characterStatPresentation.ts'

export function getRosterMemberCardPresentation(
  character: RosterCharacter,
) {
  const profession = PROFESSIONS.find(
    ({ id }) => id === character.professionId,
  )

  if (!profession) {
    throw new Error(
      `Cannot render roster member: profession config "${character.professionId}" was not found`,
    )
  }

  return {
    abilities: getCharacterAbilityDetails(character),
    duesPerSecond: profession.baseDuesPerSecond,
    profession,
    stats: getCharacterStatPresentation(character.stats),
  }
}
