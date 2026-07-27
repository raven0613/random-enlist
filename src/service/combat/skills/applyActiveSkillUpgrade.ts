import type {
  ActiveSkillBaseDefinition,
  ActiveSkillEffectDefinition,
  ActiveSkillUpgradeDefinition,
} from '../../../configs/combat/activeSkills.ts'

function assertUniqueOperationIds(
  ids: readonly string[],
  context: string,
): void {
  const seenIds = new Set<string>()

  for (const id of ids) {
    if (seenIds.has(id)) {
      throw new Error(`${context} repeats effect "${id}"`)
    }

    seenIds.add(id)
  }
}

function updateEffects(
  effects: readonly ActiveSkillEffectDefinition[],
  upgrade: ActiveSkillUpgradeDefinition,
  context: string,
): readonly ActiveSkillEffectDefinition[] {
  const replacements = upgrade.replaceEffects ?? []
  const additions = upgrade.addEffects ?? []
  const removalIds = upgrade.removeEffectIds ?? []
  const replacementIds = replacements.map(({ effectId }) => effectId)
  const additionIds = additions.map(({ effectId }) => effectId)

  assertUniqueOperationIds(replacementIds, context)
  assertUniqueOperationIds(additionIds, context)
  assertUniqueOperationIds(removalIds, context)

  const existingIds = new Set(
    effects.map(({ effectId }) => effectId),
  )
  const operatedIds = [
    ...replacementIds,
    ...additionIds,
    ...removalIds,
  ]

  assertUniqueOperationIds(operatedIds, context)

  for (const replacementId of replacementIds) {
    if (!existingIds.has(replacementId)) {
      throw new Error(
        `${context} cannot replace missing effect "${replacementId}"`,
      )
    }
  }

  for (const removalId of removalIds) {
    if (!existingIds.has(removalId)) {
      throw new Error(
        `${context} cannot remove missing effect "${removalId}"`,
      )
    }
  }

  const retainedEffects = effects
    .filter(({ effectId }) => !removalIds.includes(effectId))
    .map((effect) =>
      replacements.find(
        ({ effectId }) => effectId === effect.effectId,
      ) ?? effect
    )
  const retainedIds = new Set(
    retainedEffects.map(({ effectId }) => effectId),
  )

  for (const addition of additions) {
    if (retainedIds.has(addition.effectId)) {
      throw new Error(
        `${context} cannot add duplicate effect "${addition.effectId}"`,
      )
    }

    retainedIds.add(addition.effectId)
  }

  return [...retainedEffects, ...additions]
}

export function applyActiveSkillUpgrade(
  current: ActiveSkillBaseDefinition,
  upgrade: ActiveSkillUpgradeDefinition,
  context: string,
): ActiveSkillBaseDefinition {
  return {
    cooldownSeconds:
      upgrade.cooldownSeconds ?? current.cooldownSeconds,
    castSeconds: upgrade.castSeconds ?? current.castSeconds,
    targeting: upgrade.targeting ?? current.targeting,
    controlAccumulation:
      upgrade.controlAccumulation
      ?? current.controlAccumulation,
    delivery: upgrade.delivery ?? current.delivery,
    conditionalCast:
      upgrade.conditionalCast === undefined
        ? current.conditionalCast
        : upgrade.conditionalCast ?? undefined,
    cooldownStatusModifier:
      upgrade.cooldownStatusModifier === undefined
        ? current.cooldownStatusModifier
        : upgrade.cooldownStatusModifier ?? undefined,
    effects: updateEffects(
      current.effects,
      upgrade,
      context,
    ),
  }
}
