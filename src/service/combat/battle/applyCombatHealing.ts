import type {
  BattleEvent,
  CombatEffectSource,
  CombatantState,
} from './combatTypes.ts'

interface ApplyHealingInput {
  readonly combatants: readonly CombatantState[]
  readonly effectSource: CombatEffectSource
  readonly requestedAmount: number
  readonly sourceId: string
  readonly targetId: string
}

export function applyHealing({
  combatants,
  effectSource,
  requestedAmount,
  sourceId,
  targetId,
}: ApplyHealingInput): {
  readonly combatants: readonly CombatantState[]
  readonly event: Extract<
    BattleEvent,
    { readonly type: 'healing' }
  > | null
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
    Math.max(
      0,
      Math.round(
        requestedAmount
        * target.passiveCombatProfile
          .receivedHealingMultiplier,
      ),
    ),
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
      targetHealthBeforeHealing: target.currentHealth,
      targetHealthAfterHealing:
        target.currentHealth + healedAmount,
      effectSource,
    },
    healedAmount,
  }
}
