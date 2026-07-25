export const FORMATION_CHARACTER_DRAG_TYPE =
  'application/x-random-enlist-character-id'

export function setDraggedFormationCharacter(
  dataTransfer: DataTransfer,
  characterId: string,
): void {
  dataTransfer.effectAllowed = 'move'
  dataTransfer.setData(
    FORMATION_CHARACTER_DRAG_TYPE,
    characterId,
  )
}

export function getDraggedFormationCharacter(
  dataTransfer: DataTransfer,
): string | null {
  const characterId = dataTransfer.getData(
    FORMATION_CHARACTER_DRAG_TYPE,
  )

  return characterId.length > 0 ? characterId : null
}
