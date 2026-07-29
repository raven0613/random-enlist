import type {
  DragEvent,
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
  getDraggedFormationCharacter,
} from './formationDragData.ts'
import {
  CharacterAbilityIcons,
} from '../character/CharacterAbilityIcons.tsx'
import {
  CharacterPortraitFrame,
} from '../character/CharacterPortraitFrame.tsx'
import {
  CharacterStatList,
} from '../character/CharacterStatList.tsx'
import './CurrentFormationEditor.scss'

interface CurrentFormationEditorProps {
  readonly formation: FormationData
  readonly roster: readonly RosterCharacter[]
  readonly isChoosingOverwrite: boolean
  readonly onMoveMember: (
    characterId: string,
    positionX: number,
  ) => void
  readonly onNameChange: (name: string) => void
  readonly onPositionCharacter: (
    characterId: string,
    positionX: number,
  ) => void
  readonly onRemoveMember: (characterId: string) => void
  readonly onSaveTemplate: () => void
}

function clampPositionX(positionX: number): number {
  return Math.min(
    FORMATION_CONFIG.maximumPositionX,
    Math.max(FORMATION_CONFIG.minimumPositionX, positionX),
  )
}

export function CurrentFormationEditor({
  formation,
  roster,
  isChoosingOverwrite,
  onMoveMember,
  onNameChange,
  onPositionCharacter,
  onRemoveMember,
  onSaveTemplate,
}: CurrentFormationEditorProps) {
  const charactersById = new Map(
    roster.map((character) => [character.id, character]),
  )
  const occupiedSlots = formation.slots.filter(
    (slot) => slot.characterId !== null,
  )

  const handleTrackDrop = (
    event: DragEvent<HTMLDivElement>,
  ) => {
    event.preventDefault()

    const characterId = getDraggedFormationCharacter(
      event.dataTransfer,
    )

    if (!characterId) {
      return
    }

    const trackBounds =
      event.currentTarget.getBoundingClientRect()
    const positionX = clampPositionX(
      (event.clientX - trackBounds.left) / trackBounds.width,
    )

    onPositionCharacter(characterId, positionX)
  }

  const getPointerPositionX = (
    clientX: number,
    element: HTMLElement,
  ): number | null => {
    const track = element.parentElement

    if (!track) {
      return null
    }

    const trackBounds = track.getBoundingClientRect()

    return clampPositionX(
      (clientX - trackBounds.left) / trackBounds.width,
    )
  }

  return (
    <section
      className="current-formation-editor"
      aria-labelledby="current-formation-heading"
    >
      <div className="current-formation-editor__heading">
        <div>
          <p className="section-kicker">Active Formation</p>
          <h3 id="current-formation-heading">現正編隊</h3>
        </div>

        <label>
          <span>隊伍名稱</span>
          <input
            type="text"
            value={formation.name}
            onChange={(event) => onNameChange(event.target.value)}
          />
        </label>
      </div>

      <div
        className="current-formation-editor__track"
        aria-label="橫向出戰站位"
        onDragOver={(event) => {
          event.preventDefault()
          event.dataTransfer.dropEffect = 'move'
        }}
        onDrop={handleTrackDrop}
      >
        <span className="current-formation-editor__direction">
          敵方方向 →
        </span>

        {occupiedSlots.map((slot) => {
          const characterId = slot.characterId

          if (characterId === null) {
            return null
          }

          const character = charactersById.get(characterId)

          return (
            <button
              type="button"
              className={
                character
                  ? 'current-formation-editor__unit'
                  : 'current-formation-editor__unit current-formation-editor__unit--missing'
              }
              disabled={character === undefined}
              key={slot.slotId}
              style={{
                left: `${slot.positionX * 100}%`,
              }}
              aria-label={
                character
                  ? `調整${character.name}站位，目前位於${Math.round(slot.positionX * 100)}%`
                  : '不可用成員'
              }
              onKeyDown={(event) => {
                if (!character) {
                  return
                }

                if (event.key === 'ArrowLeft') {
                  event.preventDefault()
                  onMoveMember(
                    characterId,
                    clampPositionX(
                      slot.positionX
                      - FORMATION_CONFIG.positionStep,
                    ),
                  )
                } else if (event.key === 'ArrowRight') {
                  event.preventDefault()
                  onMoveMember(
                    characterId,
                    clampPositionX(
                      slot.positionX
                      + FORMATION_CONFIG.positionStep,
                    ),
                  )
                }
              }}
              onPointerDown={(event) => {
                if (!character) {
                  return
                }

                event.preventDefault()
                event.currentTarget.setPointerCapture(event.pointerId)
              }}
              onPointerMove={(event) => {
                if (
                  !character
                  || !event.currentTarget.hasPointerCapture(
                    event.pointerId,
                  )
                ) {
                  return
                }

                event.preventDefault()
                const positionX = getPointerPositionX(
                  event.clientX,
                  event.currentTarget,
                )

                if (positionX !== null) {
                  onMoveMember(characterId, positionX)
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
              {character ? (
                <CharacterPortraitFrame
                  character={character}
                  rarityId={character.rarity}
                  className="current-formation-editor__unit-portrait"
                  showRarityLabel={false}
                />
              ) : (
                <span aria-hidden="true">!</span>
              )}
              <strong>
                {character?.name ?? '成員不可用'}
              </strong>
            </button>
          )
        })}

        {occupiedSlots.length === 0 && (
          <p>從右側加入成員，或拖曳到這裡安排位置。</p>
        )}
      </div>

      <div className="current-formation-editor__members">
        <div className="current-formation-editor__member-heading">
          <strong>正式出戰成員</strong>
          <span>
            {occupiedSlots.length}
            {' / '}
            {FORMATION_CONFIG.maxPlayerFormationSize}
          </span>
        </div>

        {occupiedSlots.length === 0 ? (
          <p className="current-formation-editor__member-empty">
            尚未安排正式出戰成員。
          </p>
        ) : (
          <ul>
            {occupiedSlots.map((slot) => {
              const characterId = slot.characterId

              if (characterId === null) {
                return null
              }

              const character = charactersById.get(characterId)

              return (
                <li key={slot.slotId}>
                  <div className="current-formation-editor__member-identity">
                    {character ? (
                      <CharacterPortraitFrame
                        character={character}
                        rarityId={character.rarity}
                        className="current-formation-editor__member-portrait"
                      />
                    ) : (
                      <span
                        className="current-formation-editor__member-placeholder"
                        aria-hidden="true"
                      >
                        !
                      </span>
                    )}
                    <strong>
                      {character?.name ?? '成員不可用'}
                    </strong>
                  </div>

                  {character ? (
                    <CharacterStatList
                      stats={character.stats}
                      className="current-formation-editor__member-stats"
                    />
                  ) : null}

                  {character ? (
                    <CharacterAbilityIcons
                      character={character}
                      className="current-formation-editor__abilities"
                    />
                  ) : (
                    <span className="current-formation-editor__abilities-missing">
                      能力不可用
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => onRemoveMember(characterId)}
                  >
                    移除
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <button
        className="current-formation-editor__save"
        type="button"
        aria-pressed={isChoosingOverwrite}
        onClick={onSaveTemplate}
      >
        {isChoosingOverwrite ? '取消選擇覆蓋' : '儲存範本'}
      </button>
    </section>
  )
}
