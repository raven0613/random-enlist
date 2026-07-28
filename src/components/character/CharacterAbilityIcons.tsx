import abilityIconSpriteUrl from '../../assets/abilities/abilityIcons.svg'
import type {
  CharacterData,
} from '../../service/character/characterTypes.ts'
import {
  getCharacterAbilityDetails,
} from './getCharacterAbilityDetails.ts'
import {
  CharacterAbilityTooltip,
} from './CharacterAbilityTooltip.tsx'
import './CharacterAbilityIcons.scss'

interface CharacterAbilityIconsProps {
  readonly character: CharacterData
  readonly className?: string
}

export function CharacterAbilityIcons({
  character,
  className = '',
}: CharacterAbilityIconsProps) {
  const abilityDetails = getCharacterAbilityDetails(character)
  const combinedClassName = [
    'character-ability-icons',
    className,
  ].filter(Boolean).join(' ')

  return (
    <div
      className={combinedClassName}
      aria-label={`${character.name}的能力`}
    >
      {abilityDetails.map((ability) => (
        <CharacterAbilityTooltip
          ability={ability}
          className="character-ability-icons__item"
          key={ability.kind}
          triggerClassName="character-ability-icons__trigger"
        >
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <use
              href={
                `${abilityIconSpriteUrl}#ability-${ability.iconId}`
              }
            />
          </svg>
          {ability.level === null ? null : (
            <span className="character-ability-icons__level">
              Lv.{ability.level}
            </span>
          )}
        </CharacterAbilityTooltip>
      ))}
    </div>
  )
}
