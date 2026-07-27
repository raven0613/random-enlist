export {
  PASSIVE_ABILITIES,
  PASSIVE_ABILITY_DEFINITIONS,
  PASSIVE_ABILITY_MAX_LEVEL,
} from './passiveAbilities/passiveAbilityDefinitions.ts'
export type {
  PassiveAbilityConfig,
  PassiveAbilityId,
} from './passiveAbilities/passiveAbilityDefinitions.ts'
export type {
  PassiveAbilityDefinition,
  PassiveAbilityEffectDefinition,
  PassiveAbilityEffectRole,
  PassiveAbilityModifierDefinition,
  PassiveAbilityReactionAction,
  PassiveAbilityReactionDefinition,
  PassiveAbilityReactionTarget,
  PassiveAbilityReactionTrigger,
  PassiveAbilityUpgradeDefinition,
  PassiveDamageKind,
  ResolvedPassiveAbilityConfig,
} from './passiveAbilities/passiveAbilityTypes.ts'

import type {
  PassiveAbilityId,
} from './passiveAbilities/passiveAbilityDefinitions.ts'

export interface PassiveAbilityLoadout {
  readonly id: PassiveAbilityId
  readonly level: number
}
