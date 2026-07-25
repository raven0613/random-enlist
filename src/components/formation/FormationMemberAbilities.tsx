import type {
  RosterCharacter,
} from '../../service/character/characterTypes.ts'
import {
  CharacterAbilityIcons,
} from '../character/CharacterAbilityIcons.tsx'

interface FormationMemberAbilitiesProps {
  readonly character: RosterCharacter
}

export function FormationMemberAbilities({
  character,
}: FormationMemberAbilitiesProps) {
  return (
    <CharacterAbilityIcons
      character={character}
      className="formation-member-abilities"
    />
  )
}
