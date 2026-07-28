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
  CharacterPortrait,
} from './CharacterPortrait.tsx'
import {
  CharacterRarityBadge,
} from './CharacterRarityBadge.tsx'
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
        <CharacterPortrait
          character={character}
          className="character-summary__portrait"
        />

        <div>
          <div className="character-summary__classification">
            <p className="character-summary__profession">
              {profession.displayName}
            </p>
            <CharacterRarityBadge rarityId={character.rarity} />
          </div>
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

      <dl className="character-summary__stats">
        <div>
          <dt>生命</dt>
          <dd>{character.stats.health}</dd>
        </div>
        <div>
          <dt>攻擊</dt>
          <dd>{character.stats.attack}</dd>
        </div>
        <div>
          <dt>防禦</dt>
          <dd>{character.stats.defense}</dd>
        </div>
        <div>
          <dt>攻速</dt>
          <dd>{character.stats.attacksPerSecond}/秒</dd>
        </div>
        <div>
          <dt>移速</dt>
          <dd>{character.stats.movementSpeed}</dd>
        </div>
      </dl>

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
