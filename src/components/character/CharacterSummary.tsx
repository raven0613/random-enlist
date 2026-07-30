import {
  PROFESSIONS,
} from '../../configs/character/professions.ts'
import type {
  CandidateCharacter,
} from '../../service/character/characterTypes.ts'
import {
  getCharacterAbilityDetails,
} from './getCharacterAbilityDetails.ts'
import type {
  CharacterAbilityDetail,
} from './getCharacterAbilityDetails.ts'
import {
  AbilityGrowthButton,
} from './AbilityGrowthButton.tsx'
import {
  CharacterPortraitFrame,
} from './CharacterPortraitFrame.tsx'
import {
  CharacterStatList,
} from './CharacterStatList.tsx'
import './CharacterSummary.scss'

interface CharacterSummaryProps {
  readonly character: CandidateCharacter
}

function getCandidateAbilityLabel(
  kind: CharacterAbilityDetail['kind'],
): string {
  switch (kind) {
    case 'basic_attack':
      return '普通攻擊'
    case 'active_skill':
      return '主動技能'
    case 'passive_ability':
      return '被動能力'
  }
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
              {getCandidateAbilityLabel(ability.kind)}
            </span>
            <strong>{ability.displayName}</strong>
            <p>{ability.description}</p>
            <AbilityGrowthButton ability={ability} />
          </section>
        ))}
      </div>
    </article>
  )
}
