import {
  createContext,
  useContext,
} from 'react'
import type {
  AbilityGrowthModalRequest,
} from './abilityGrowthModalState.ts'

export interface AbilityGrowthModalContextValue {
  readonly closeAbilityGrowth: () => void
  readonly isAbilityGrowthModalActive: () => boolean
  readonly openAbilityGrowth: (
    request: AbilityGrowthModalRequest,
    returnFocusElement: HTMLElement,
  ) => void
}

export const AbilityGrowthModalContext =
  createContext<AbilityGrowthModalContextValue | null>(null)

export function useAbilityGrowthModal(
): AbilityGrowthModalContextValue {
  const context = useContext(AbilityGrowthModalContext)

  if (!context) {
    throw new Error(
      'Ability growth modal must be used within AbilityGrowthModalProvider',
    )
  }

  return context
}
