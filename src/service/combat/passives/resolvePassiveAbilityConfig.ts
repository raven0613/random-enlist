import {
  PASSIVE_ABILITY_DEFINITIONS,
  PASSIVE_ABILITY_MAX_LEVEL,
} from '../../../configs/combat/passiveAbilities.ts'
import type {
  PassiveAbilityDefinition,
  ResolvedPassiveAbilityConfig,
} from '../../../configs/combat/passiveAbilities.ts'
import {
  applyPassiveAbilityUpgrade,
} from './applyPassiveAbilityUpgrade.ts'
import {
  validatePassiveAbilityDefinitions,
} from './validatePassiveAbilityDefinitions.ts'

validatePassiveAbilityDefinitions(
  PASSIVE_ABILITY_DEFINITIONS,
)

interface ResolvePassiveAbilityConfigOptions {
  readonly definitions?:
    readonly PassiveAbilityDefinition[]
  readonly level: number
  readonly passiveAbilityId: string
}

export function resolvePassiveAbilityConfig({
  definitions = PASSIVE_ABILITY_DEFINITIONS,
  level,
  passiveAbilityId,
}: ResolvePassiveAbilityConfigOptions): ResolvedPassiveAbilityConfig {
  if (
    !Number.isInteger(level)
    || level < 1
    || level > PASSIVE_ABILITY_MAX_LEVEL
  ) {
    throw new Error(
      `Cannot resolve passive ability ${passiveAbilityId}: level ${level} is outside 1 through ${PASSIVE_ABILITY_MAX_LEVEL}`,
    )
  }

  const definition = definitions.find(
    ({ id }) => id === passiveAbilityId,
  )

  if (!definition) {
    throw new Error(
      `Cannot resolve passive ability ${passiveAbilityId}: definition was not found`,
    )
  }

  let effects = definition.baseEffects

  for (const upgradeLevel of [2, 3, 4, 5] as const) {
    if (upgradeLevel > level) {
      break
    }

    const levelKey = `level${upgradeLevel}` as const

    effects = applyPassiveAbilityUpgrade(
      effects,
      definition.upgrades[levelKey],
      `Passive ability ${passiveAbilityId} ${levelKey}`,
    )
  }

  return {
    id: definition.id,
    displayName: definition.displayName,
    iconId: definition.iconId,
    level,
    effects: [...effects],
  }
}
