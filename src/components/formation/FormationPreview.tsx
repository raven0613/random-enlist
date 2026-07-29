import type {
  PointerEvent,
} from 'react'
import {
  FORMATION_CONFIG,
} from '../../configs/combat/formationConfig.ts'
import type {
  RosterCharacter,
} from '../../service/character/characterTypes.ts'
import type {
  FormationData,
} from '../../service/combat/formation/formationTypes.ts'
import {
  clampFormationPreviewPositionX,
  getFormationPreviewPositionX,
} from './formationPreviewPosition.ts'
import {
  CharacterPortraitFrame,
} from '../character/CharacterPortraitFrame.tsx'
import './FormationPreview.scss'

interface FormationPreviewProps {
  readonly formation: FormationData
  readonly roster: readonly RosterCharacter[]
  readonly onMoveMember: (
    characterId: string,
    positionX: number,
  ) => void
}

export function FormationPreview({
  formation,
  roster,
  onMoveMember,
}: FormationPreviewProps) {
  const charactersById = new Map(
    roster.map((character) => [character.id, character]),
  )
  const assignedSlots = formation.slots.filter(
    ({ characterId }) => characterId !== null,
  )
  const moveFromPointer = (
    event: PointerEvent<HTMLButtonElement>,
    characterId: string,
  ) => {
    const track = event.currentTarget.parentElement

    if (!track) {
      return
    }

    const trackBounds = track.getBoundingClientRect()
    const positionX = getFormationPreviewPositionX({
      clientX: event.clientX,
      config: FORMATION_CONFIG,
      trackLeft: trackBounds.left,
      trackWidth: trackBounds.width,
    })

    if (positionX !== null) {
      onMoveMember(characterId, positionX)
    }
  }

  return (
    <div
      className="formation-preview"
      aria-label={`${formation.name}目前站位`}
    >
      <div className="formation-preview__label">
        <span>現正編隊</span>
        <strong>{formation.name}</strong>
      </div>

      <div className="formation-preview__track">
        {assignedSlots.map((slot) => {
          const characterId = slot.characterId

          if (characterId === null) {
            return null
          }

          const character = charactersById.get(characterId)
          const className = character
            ? 'formation-preview__unit'
            : 'formation-preview__unit formation-preview__unit--missing'
          const style = {
            left: `${slot.positionX * 100}%`,
          }

          if (!character) {
            return (
              <div
                className={className}
                key={slot.slotId}
                style={style}
              >
                <span aria-hidden="true">!</span>
                <strong>空缺</strong>
              </div>
            )
          }

          return (
            <button
              type="button"
              className={className}
              key={slot.slotId}
              style={style}
              aria-label={`調整${character.name}站位，目前位於${Math.round(slot.positionX * 100)}%`}
              onKeyDown={(event) => {
                const direction =
                  event.key === 'ArrowLeft'
                    ? -1
                    : event.key === 'ArrowRight'
                      ? 1
                      : 0

                if (direction === 0) {
                  return
                }

                event.preventDefault()
                onMoveMember(
                  characterId,
                  clampFormationPreviewPositionX(
                    slot.positionX
                    + direction * FORMATION_CONFIG.positionStep,
                    FORMATION_CONFIG,
                  ),
                )
              }}
              onPointerCancel={(event) => {
                if (
                  event.currentTarget.hasPointerCapture(
                    event.pointerId,
                  )
                ) {
                  event.currentTarget.releasePointerCapture(
                    event.pointerId,
                  )
                }
              }}
              onPointerDown={(event) => {
                event.preventDefault()
                event.currentTarget.setPointerCapture(event.pointerId)
              }}
              onPointerMove={(event) => {
                if (
                  event.currentTarget.hasPointerCapture(
                    event.pointerId,
                  )
                ) {
                  moveFromPointer(event, characterId)
                }
              }}
              onPointerUp={(event) => {
                if (
                  event.currentTarget.hasPointerCapture(
                    event.pointerId,
                  )
                ) {
                  event.currentTarget.releasePointerCapture(
                    event.pointerId,
                  )
                }
              }}
            >
              <CharacterPortraitFrame
                character={character}
                rarityId={character.rarity}
                className="formation-preview__portrait"
                showRarityLabel={false}
              />
              <strong>{character.name}</strong>
            </button>
          )
        })}
      </div>

      <span className="formation-preview__direction">
        預定敵方方向 →
      </span>
    </div>
  )
}
