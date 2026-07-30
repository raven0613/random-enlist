import type {
  ActiveSkillBranch,
} from '../../configs/combat/activeSkills.ts'

export type AbilityGrowthModalRequest =
  | {
      readonly abilityId: string
      readonly currentBranch: ActiveSkillBranch | null
      readonly displayName: string
      readonly kind: 'active_skill'
    }
  | {
      readonly abilityId: string
      readonly currentBranch: null
      readonly displayName: string
      readonly kind: 'passive_ability'
    }

export interface AbilityGrowthModalState {
  readonly request: AbilityGrowthModalRequest | null
}

export type AbilityGrowthModalAction =
  | {
      readonly request: AbilityGrowthModalRequest
      readonly type: 'open'
    }
  | {
      readonly type: 'close'
    }

export const INITIAL_ABILITY_GROWTH_MODAL_STATE:
  AbilityGrowthModalState = {
    request: null,
  }

export function reduceAbilityGrowthModalState(
  state: AbilityGrowthModalState,
  action: AbilityGrowthModalAction,
): AbilityGrowthModalState {
  switch (action.type) {
    case 'open':
      return {
        request: action.request,
      }
    case 'close':
      return state.request === null
        ? state
        : INITIAL_ABILITY_GROWTH_MODAL_STATE
  }
}
