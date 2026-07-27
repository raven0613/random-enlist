import type {
  PassiveAbilityEffectDefinition,
  PassiveAbilityUpgradeDefinition,
} from '../../../configs/combat/passiveAbilities.ts'

export function applyPassiveAbilityUpgrade(
  currentEffects: readonly PassiveAbilityEffectDefinition[],
  upgrade: PassiveAbilityUpgradeDefinition,
  context: string,
): readonly PassiveAbilityEffectDefinition[] {
  const removedEffectIds = new Set(
    upgrade.removeEffectIds ?? [],
  )
  let effects = currentEffects.filter(
    ({ effectId }) => !removedEffectIds.has(effectId),
  )

  for (const effectId of removedEffectIds) {
    if (!currentEffects.some((effect) => effect.effectId === effectId)) {
      throw new Error(
        `${context} removes unknown effect ${effectId}`,
      )
    }
  }

  for (const replacement of upgrade.replaceEffects ?? []) {
    const replacementIndex = effects.findIndex(
      ({ effectId }) => effectId === replacement.effectId,
    )

    if (replacementIndex < 0) {
      throw new Error(
        `${context} replaces unknown effect ${replacement.effectId}`,
      )
    }

    effects = effects.map((effect, effectIndex) =>
      effectIndex === replacementIndex
        ? replacement
        : effect
    )
  }

  for (const addedEffect of upgrade.addEffects ?? []) {
    if (
      effects.some(
        ({ effectId }) => effectId === addedEffect.effectId,
      )
    ) {
      throw new Error(
        `${context} adds duplicate effect ${addedEffect.effectId}`,
      )
    }

    effects = [...effects, addedEffect]
  }

  return effects
}
