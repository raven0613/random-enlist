import type {
  RosterCharacter,
} from './characterTypes.ts'

export function advanceCharacterStatuses(
  roster: readonly RosterCharacter[],
  currentRoundSeconds: number,
  idleBeforeWorkSeconds: number,
): readonly RosterCharacter[] {
  let hasStatusChange = false

  const nextRoster = roster.map((character) => {
    if (
      character.status !== 'idle'
      || character.idleSinceRoundSeconds === null
      || currentRoundSeconds - character.idleSinceRoundSeconds
        < idleBeforeWorkSeconds
    ) {
      return character
    }

    hasStatusChange = true

    return {
      ...character,
      status: 'working' as const,
      idleSinceRoundSeconds: null,
    }
  })

  return hasStatusChange ? nextRoster : roster
}
