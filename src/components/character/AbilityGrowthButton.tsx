import type {
  ActiveSkillBranch,
} from '../../configs/combat/activeSkills.ts'
import type {
  CharacterAbilityDetail,
} from './getCharacterAbilityDetails.ts'
import {
  useAbilityGrowthModal,
} from './abilityGrowthModalContext.ts'
import type {
  AbilityGrowthModalRequest,
} from './abilityGrowthModalState.ts'
import './AbilityGrowthButton.scss'

type AbilityGrowthButtonProps =
  | {
      readonly ability: CharacterAbilityDetail
      readonly abilityId?: never
      readonly className?: string
      readonly currentBranch?: never
      readonly displayName?: never
      readonly kind?: never
    }
  | {
      readonly ability?: never
      readonly abilityId: string
      readonly className?: string
      readonly currentBranch?: ActiveSkillBranch | null
      readonly displayName: string
      readonly kind: 'active_skill' | 'passive_ability'
    }

function getGrowthRequest(
  props: AbilityGrowthButtonProps,
): AbilityGrowthModalRequest | null {
  if (props.ability) {
    if (props.ability.kind === 'basic_attack') {
      return null
    }

    return props.ability.kind === 'active_skill'
      ? {
          abilityId: props.ability.abilityId,
          currentBranch: props.ability.branch,
          displayName: props.ability.displayName,
          kind: 'active_skill',
        }
      : {
          abilityId: props.ability.abilityId,
          currentBranch: null,
          displayName: props.ability.displayName,
          kind: 'passive_ability',
        }
  }

  return props.kind === 'active_skill'
    ? {
        abilityId: props.abilityId,
        currentBranch: props.currentBranch ?? null,
        displayName: props.displayName,
        kind: 'active_skill',
      }
    : {
        abilityId: props.abilityId,
        currentBranch: null,
        displayName: props.displayName,
        kind: 'passive_ability',
      }
}

export function AbilityGrowthButton(
  props: AbilityGrowthButtonProps,
) {
  const { openAbilityGrowth } = useAbilityGrowthModal()
  const request = getGrowthRequest(props)

  if (!request) {
    return null
  }

  return (
    <button
      className={[
        'ability-growth-button',
        props.className ?? '',
      ].filter(Boolean).join(' ')}
      type="button"
      onClick={(event) => {
        openAbilityGrowth(request, event.currentTarget)
      }}
    >
      查看完整成長
    </button>
  )
}
