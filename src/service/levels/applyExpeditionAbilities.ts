import type {
  BattleSetup,
} from '../combat/battle/combatTypes.ts'
import type {
  ExpeditionAbilityConfig,
} from './levelTypes.ts'

function multiply(
  value: number,
  multiplier: number | undefined,
): number {
  return value * (multiplier ?? 1)
}

export function applyExpeditionAbilities({
  abilities,
  abilityIds,
  setup,
}: {
  readonly abilities: readonly ExpeditionAbilityConfig[]
  readonly abilityIds: readonly string[]
  readonly setup: BattleSetup
}): BattleSetup {
  const selectedAbilities = abilityIds.map((abilityId) => {
    const ability = abilities.find(({ id }) => id === abilityId)

    if (!ability) {
      throw new Error(`Unknown expedition ability ${abilityId}`)
    }

    return ability
  })
  const combinedModifiers = selectedAbilities.reduce(
    (combined, { statModifiers }) => ({
      healthMultiplier:
        combined.healthMultiplier
        * (statModifiers.healthMultiplier ?? 1),
      attackMultiplier:
        combined.attackMultiplier
        * (statModifiers.attackMultiplier ?? 1),
      defenseMultiplier:
        combined.defenseMultiplier
        * (statModifiers.defenseMultiplier ?? 1),
      attacksPerSecondMultiplier:
        combined.attacksPerSecondMultiplier
        * (statModifiers.attacksPerSecondMultiplier ?? 1),
    }),
    {
      healthMultiplier: 1,
      attackMultiplier: 1,
      defenseMultiplier: 1,
      attacksPerSecondMultiplier: 1,
    },
  )

  return {
    ...setup,
    teams: {
      ...setup.teams,
      player: setup.teams.player.map((combatant) => ({
        ...combatant,
        stats: {
          ...combatant.stats,
          health: multiply(
            combatant.stats.health,
            combinedModifiers.healthMultiplier,
          ),
          attack: multiply(
            combatant.stats.attack,
            combinedModifiers.attackMultiplier,
          ),
          defense: multiply(
            combatant.stats.defense,
            combinedModifiers.defenseMultiplier,
          ),
          attacksPerSecond: multiply(
            combatant.stats.attacksPerSecond,
            combinedModifiers.attacksPerSecondMultiplier,
          ),
        },
      })),
    },
  }
}
