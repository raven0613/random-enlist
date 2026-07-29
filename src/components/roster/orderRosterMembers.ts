import type {
  RosterCharacter,
} from '../../service/character/characterTypes.ts'

export function orderRosterMembersByFormation(
  roster: readonly RosterCharacter[],
  assignedCharacterIds: ReadonlySet<string>,
): readonly RosterCharacter[] {
  const assignedMembers: RosterCharacter[] = []
  const reserveMembers: RosterCharacter[] = []

  for (const character of roster) {
    if (assignedCharacterIds.has(character.id)) {
      assignedMembers.push(character)
    } else {
      reserveMembers.push(character)
    }
  }

  return [
    ...assignedMembers,
    ...reserveMembers,
  ]
}
