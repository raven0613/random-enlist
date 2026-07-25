import type {
  CombatModifierEffect,
} from './combatTypes.ts'

export function advanceCombatModifiers(
  modifiers: readonly CombatModifierEffect[],
  elapsedSeconds: number,
): readonly CombatModifierEffect[] {
  return modifiers.flatMap((modifier) => {
    const remainingSeconds =
      modifier.remainingSeconds - elapsedSeconds

    return remainingSeconds > Number.EPSILON
      ? [{
          ...modifier,
          remainingSeconds,
        }]
      : []
  })
}

export function getAttackModifierMultiplier(
  modifiers: readonly CombatModifierEffect[],
  targetId: string,
): number {
  const ratioByLayer = new Map<string, number>()

  for (const modifier of modifiers) {
    if (
      modifier.targetId !== targetId
      || modifier.type !== 'attack_ratio'
    ) {
      continue
    }

    ratioByLayer.set(
      modifier.layer,
      (ratioByLayer.get(modifier.layer) ?? 0) + modifier.ratio,
    )
  }

  let multiplier = 1

  for (const layerRatio of ratioByLayer.values()) {
    multiplier *= 1 + layerRatio
  }

  return multiplier
}
