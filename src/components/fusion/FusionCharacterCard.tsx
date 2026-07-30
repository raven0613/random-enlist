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
import {
  getFusionCharacterCardPresentation,
} from './fusionCharacterCardPresentation.ts'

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
  const presentation =
    getFusionCharacterCardPresentation(character)

  return (
    <article
      className="fusion-character-card"
      aria-label={
        `${presentation.profession.displayName} ${character.name}`
      }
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
          <small>{presentation.profession.displayName}</small>
          {isInCurrentFormation ? (
            <span className="fusion-character-card__formation-badge">
              編隊中
            </span>
          ) : null}
          <strong>{character.name}</strong>
          <span>{detail}</span>
          <span className="fusion-character-card__dues">
            會費 +${presentation.duesPerSecond}/秒
          </span>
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
