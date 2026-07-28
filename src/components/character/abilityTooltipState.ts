export interface AbilityTooltipState {
  readonly isFocused: boolean
  readonly isHovered: boolean
  readonly isPinned: boolean
  readonly isTransientDismissed: boolean
}

export type AbilityTooltipAction =
  | {
      readonly type: 'blur'
    }
  | {
      readonly type: 'dismiss'
    }
  | {
      readonly type: 'focus'
    }
  | {
      readonly type: 'pointer_enter'
    }
  | {
      readonly type: 'pointer_leave'
    }
  | {
      readonly type: 'toggle_pin'
    }

export const INITIAL_ABILITY_TOOLTIP_STATE:
  AbilityTooltipState = {
    isFocused: false,
    isHovered: false,
    isPinned: false,
    isTransientDismissed: false,
  }

export function isAbilityTooltipVisible(
  state: AbilityTooltipState,
): boolean {
  return state.isPinned || (
    !state.isTransientDismissed
    && (state.isFocused || state.isHovered)
  )
}

export function reduceAbilityTooltipState(
  state: AbilityTooltipState,
  action: AbilityTooltipAction,
): AbilityTooltipState {
  switch (action.type) {
    case 'blur':
      return {
        ...state,
        isFocused: false,
        isTransientDismissed: state.isHovered
          ? state.isTransientDismissed
          : false,
      }
    case 'dismiss':
      return {
        ...state,
        isPinned: false,
        isTransientDismissed: true,
      }
    case 'focus':
      return {
        ...state,
        isFocused: true,
      }
    case 'pointer_enter':
      return {
        ...state,
        isHovered: true,
      }
    case 'pointer_leave':
      return {
        ...state,
        isHovered: false,
        isTransientDismissed: state.isFocused
          ? state.isTransientDismissed
          : false,
      }
    case 'toggle_pin':
      return {
        ...state,
        isPinned: !state.isPinned,
        isTransientDismissed: state.isPinned,
      }
  }
}
