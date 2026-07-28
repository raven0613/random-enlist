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
  CharacterPortrait,
} from '../character/CharacterPortrait.tsx'
import {
  CharacterRarityBadge,
} from '../character/CharacterRarityBadge.tsx'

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
        <CharacterPortrait
          character={character}
          className="fusion-character-card__portrait"
        />
        <span className="fusion-character-card__identity">
          <span className="fusion-character-card__classification">
            <small>{profession.displayName}</small>
            <CharacterRarityBadge rarityId={character.rarity} />
          </span>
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

      <CharacterAbilityIcons
        character={character}
        className="fusion-character-card__abilities"
      />
    </article>
  )
}
