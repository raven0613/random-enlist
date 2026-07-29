import {
  PROFESSIONS,
} from '../../configs/character/professions.ts'
import type {
  CandidateCharacter,
  RosterCharacter,
} from '../../service/character/characterTypes.ts'
import {
  CharacterAbilityIcons,
} from '../character/CharacterAbilityIcons.tsx'
import {
  CharacterPortraitFrame,
} from '../character/CharacterPortraitFrame.tsx'
import {
  CharacterStatList,
} from '../character/CharacterStatList.tsx'

interface FusionCharacterCardProps {
  readonly character: CandidateCharacter | RosterCharacter
  readonly checked: boolean
  readonly controlType: 'checkbox' | 'radio'
  readonly disabled?: boolean
  readonly detail: string
  readonly inputName?: string
  readonly isInCurrentFormation?: boolean
  readonly onChange: () => void
  readonly statusMessage?: string
}

export function FusionCharacterCard({
  character,
  checked,
  controlType,
  disabled = false,
  detail,
  inputName,
  isInCurrentFormation = false,
  onChange,
  statusMessage,
}: FusionCharacterCardProps) {
  const profession = PROFESSIONS.find(
    ({ id }) => id === character.professionId,
  )

  if (!profession) {
    throw new Error(
      `Cannot render fusion character card: profession config "${character.professionId}" was not found`,
    )
  }

  return (
    <article
      className="fusion-character-card"
      aria-label={`${profession.displayName} ${character.name}`}
    >
      <label className="fusion-character-card__selection">
        <input
          type={controlType}
          name={inputName}
          checked={checked}
          disabled={disabled}
          onChange={onChange}
        />
        <CharacterPortraitFrame
          character={character}
          rarityId={character.rarity}
          className="fusion-character-card__portrait"
        />
        <span className="fusion-character-card__identity">
          <small>{profession.displayName}</small>
          {isInCurrentFormation ? (
            <span className="fusion-character-card__formation-badge">
              編隊中
            </span>
          ) : null}
          <strong>{character.name}</strong>
          <span>{detail}</span>
          {statusMessage ? <em>{statusMessage}</em> : null}
        </span>
      </label>

      <CharacterStatList
        stats={character.stats}
        className="fusion-character-card__stats"
      />

      <CharacterAbilityIcons
        character={character}
        className="fusion-character-card__abilities"
      />
    </article>
  )
}
