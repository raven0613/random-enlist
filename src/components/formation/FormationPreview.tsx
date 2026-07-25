import type {
  RosterCharacter,
} from '../../service/character/characterTypes.ts'
import type {
  FormationData,
} from '../../service/combat/formation/formationTypes.ts'
import './FormationPreview.scss'

interface FormationPreviewProps {
  readonly formation: FormationData
  readonly roster: readonly RosterCharacter[]
}

export function FormationPreview({
  formation,
  roster,
}: FormationPreviewProps) {
  const charactersById = new Map(
    roster.map((character) => [character.id, character]),
  )
  const assignedSlots = formation.slots.filter(
    ({ characterId }) => characterId !== null,
  )

  return (
    <div
      className="formation-preview"
      aria-label={`${formation.name}目前站位`}
    >
      <div className="formation-preview__label">
        <span>現正編隊</span>
        <strong>{formation.name}</strong>
      </div>

      {assignedSlots.map((slot) => {
        const characterId = slot.characterId

        if (characterId === null) {
          return null
        }

        const character = charactersById.get(characterId)

        return (
          <div
            className={
              character
                ? 'formation-preview__unit'
                : 'formation-preview__unit formation-preview__unit--missing'
            }
            key={slot.slotId}
            style={{
              left: `${8 + slot.positionX * 52}%`,
            }}
          >
            <span aria-hidden="true">
              {character?.name.slice(0, 1) ?? '!'}
            </span>
            <strong>{character?.name ?? '空缺'}</strong>
          </div>
        )
      })}

      <span className="formation-preview__direction">
        預定敵方方向 →
      </span>
    </div>
  )
}
