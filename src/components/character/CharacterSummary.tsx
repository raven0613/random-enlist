import {
  PROFESSIONS,
} from '../../configs/character/professions.ts'
import type {
  CandidateCharacter,
  RosterCharacter,
} from '../../service/character/characterTypes.ts'
import {
  CHARACTER_STATUS_LABELS,
} from './characterStatusLabels.ts'
import {
  getCharacterAbilityDetails,
} from './getCharacterAbilityDetails.ts'
import {
  CharacterPortraitFrame,
} from './CharacterPortraitFrame.tsx'
import {
  CharacterStatList,
} from './CharacterStatList.tsx'
import './CharacterSummary.scss'

interface CharacterSummaryProps {
  readonly character: CandidateCharacter | RosterCharacter
}

export function CharacterSummary({
  character,
}: CharacterSummaryProps) {
  const profession = PROFESSIONS.find(
    ({ id }) => id === character.professionId,
  )

  if (!profession) {
    throw new Error(
      `Cannot render character: profession config "${character.professionId}" was not found`,
    )
  }

  const abilityDetails = getCharacterAbilityDetails(character)

  return (
    <article
      className="character-summary"
      aria-label={`${profession.displayName} ${character.name}`}
    >
      <div className="character-summary__heading">
        <CharacterPortraitFrame
          character={character}
          rarityId={character.rarity}
          className="character-summary__portrait"
        />

        <div>
          <p className="character-summary__profession">
            {profession.displayName}
          </p>
          <h3>{character.name}</h3>
          <p className="character-summary__status">
            {CHARACTER_STATUS_LABELS[character.status]}
          </p>
        </div>

        <div className="character-summary__dues">
          <span>會費</span>
          <strong>${profession.baseDuesPerSecond}/秒</strong>
        </div>
      </div>

      <CharacterStatList
        stats={character.stats}
        className="character-summary__stats"
      />

      <div className="character-summary__abilities">
        {abilityDetails.map((ability) => (
          <section key={ability.kind}>
            <span>
              {ability.label}
              {ability.progressText
                ? ` · ${ability.progressText}`
                : ''}
            </span>
            <strong>{ability.displayName}</strong>
            <p>{ability.description}</p>
          </section>
        ))}
      </div>
    </article>
  )
}
