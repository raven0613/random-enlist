import type {
  BattleEvent,
  CombatantState,
} from './combatTypes.ts'

export function applyHealing(
  combatants: readonly CombatantState[],
  sourceId: string,
  targetId: string,
  requestedAmount: number,
): {
  readonly combatants: readonly CombatantState[]
  readonly event: BattleEvent | null
  readonly healedAmount: number
} {
  const target = combatants.find(
    ({ instanceId }) => instanceId === targetId,
  )

  if (!target?.isAlive) {
    return {
      combatants,
      event: null,
      healedAmount: 0,
    }
  }

  const healedAmount = Math.min(
    target.stats.health - target.currentHealth,
    Math.max(0, Math.round(requestedAmount)),
  )

  if (healedAmount <= 0) {
    return {
      combatants,
      event: null,
      healedAmount: 0,
    }
  }

  return {
    combatants: combatants.map((combatant) =>
      combatant.instanceId === targetId
        ? {
            ...combatant,
            currentHealth:
              combatant.currentHealth + healedAmount,
          }
        : combatant
    ),
    event: {
      type: 'healing',
      sourceId,
      targetId,
      amount: healedAmount,
    },
    healedAmount,
  }
}
