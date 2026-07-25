import {
  useId,
  useState,
} from 'react'
import type {
  RosterCharacter,
} from '../../service/character/characterTypes.ts'
import {
  getCharacterAbilityDetails,
} from '../character/getCharacterAbilityDetails.ts'
import './FormationMemberAbilities.scss'

interface FormationMemberAbilitiesProps {
  readonly character: RosterCharacter
}

export function FormationMemberAbilities({
  character,
}: FormationMemberAbilitiesProps) {
  const tooltipIdPrefix = useId()
  const [openedAbilityKind, setOpenedAbilityKind] =
    useState<string | null>(null)
  const abilityDetails = getCharacterAbilityDetails(character)

  return (
    <div
      className="formation-member-abilities"
      aria-label={`${character.name}的能力`}
    >
      {abilityDetails.map((ability) => {
        const tooltipId = `${tooltipIdPrefix}-${ability.kind}`
        const isOpened = openedAbilityKind === ability.kind

        return (
          <div
            className={
              isOpened
                ? 'formation-member-abilities__item formation-member-abilities__item--open'
                : 'formation-member-abilities__item'
            }
            key={ability.kind}
          >
            <button
              type="button"
              aria-describedby={tooltipId}
              aria-expanded={isOpened}
              aria-label={`${ability.label}：${ability.displayName}`}
              onClick={() =>
                setOpenedAbilityKind((openedKind) =>
                  openedKind === ability.kind
                    ? null
                    : ability.kind,
                )}
            >
              <span aria-hidden="true">{ability.iconText}</span>
            </button>

            <div
              className="formation-member-abilities__tooltip"
              id={tooltipId}
              role="tooltip"
            >
              <span>{ability.label}</span>
              <strong>{ability.displayName}</strong>
              <p>{ability.description}</p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
