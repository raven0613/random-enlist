import {
  useId,
  useState,
} from 'react'
import abilityIconSpriteUrl from '../../assets/abilities/abilityIcons.svg'
import type {
  CharacterData,
} from '../../service/character/characterTypes.ts'
import {
  getCharacterAbilityDetails,
} from './getCharacterAbilityDetails.ts'
import './CharacterAbilityIcons.scss'

interface CharacterAbilityIconsProps {
  readonly character: CharacterData
  readonly className?: string
}

export function CharacterAbilityIcons({
  character,
  className = '',
}: CharacterAbilityIconsProps) {
  const tooltipIdPrefix = useId()
  const [openedAbilityKind, setOpenedAbilityKind] =
    useState<string | null>(null)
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
      {abilityDetails.map((ability) => {
        const tooltipId = `${tooltipIdPrefix}-${ability.kind}`
        const isOpened = openedAbilityKind === ability.kind

        return (
          <div
            className={
              isOpened
                ? 'character-ability-icons__item character-ability-icons__item--open'
                : 'character-ability-icons__item'
            }
            key={ability.kind}
          >
            <button
              type="button"
              aria-describedby={tooltipId}
              aria-expanded={isOpened}
              aria-label={[
                `${ability.label}：${ability.displayName}`,
                ability.progressText,
              ].filter(Boolean).join('，')}
              title={`${ability.displayName}：${ability.description}`}
              onClick={() =>
                setOpenedAbilityKind((openedKind) =>
                  openedKind === ability.kind
                    ? null
                    : ability.kind,
                )}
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
            </button>

            <div
              className="character-ability-icons__tooltip"
              id={tooltipId}
              role="tooltip"
            >
              <span>
                {ability.label}
                {ability.progressText
                  ? ` · ${ability.progressText}`
                  : ''}
              </span>
              <strong>{ability.displayName}</strong>
              <p>{ability.description}</p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
