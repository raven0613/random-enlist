import {
  PRECISION_CALIBRATION_DEFINITION,
  SKILLED_HANDS_DEFINITION,
  VICTORY_PURSUIT_DEFINITION,
} from './offensivePassiveDefinitions.ts'
import {
  IRON_STANCE_DEFINITION,
  LIGHT_STEP_DEFINITION,
  OVERFLOW_CARE_DEFINITION,
  ROBUST_PHYSIQUE_DEFINITION,
} from './defensivePassiveDefinitions.ts'
import {
  CALM_FOCUS_DEFINITION,
  MOMENTUM_RECOVERY_DEFINITION,
  RESCUE_INSTINCT_DEFINITION,
} from './supportPassiveDefinitions.ts'
import type {
  PassiveAbilityDefinition,
} from './passiveAbilityTypes.ts'

export const PASSIVE_ABILITY_MAX_LEVEL = 5

export const PASSIVE_ABILITY_DEFINITIONS = [
  PRECISION_CALIBRATION_DEFINITION,
  ROBUST_PHYSIQUE_DEFINITION,
  SKILLED_HANDS_DEFINITION,
  IRON_STANCE_DEFINITION,
  LIGHT_STEP_DEFINITION,
  CALM_FOCUS_DEFINITION,
  VICTORY_PURSUIT_DEFINITION,
  RESCUE_INSTINCT_DEFINITION,
  MOMENTUM_RECOVERY_DEFINITION,
  OVERFLOW_CARE_DEFINITION,
] as const satisfies readonly PassiveAbilityDefinition[]

export const PASSIVE_ABILITIES = PASSIVE_ABILITY_DEFINITIONS

export type PassiveAbilityId =
  (typeof PASSIVE_ABILITY_DEFINITIONS)[number]['id']
export type PassiveAbilityConfig =
  PassiveAbilityDefinition & {
    readonly id: PassiveAbilityId
  }
