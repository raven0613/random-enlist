import type {
  ActiveSkillEffectDefinition,
} from '../../../configs/combat/activeSkills.ts'
import {
  assertFiniteRange,
  assertNonEmptyText,
} from './activeSkillValidationAssertions.ts'

type StatusEffect = Extract<
  ActiveSkillEffectDefinition,
  { readonly type: 'apply_status' }
>

export function validateActiveSkillStatusEffect(
  effect: StatusEffect,
  context: string,
): void {
  const { payload } = effect.status

  assertFiniteRange(
    effect.status.durationSeconds,
    'durationSeconds',
    context,
    Number.EPSILON,
  )
  assertNonEmptyText(effect.status.statusId, 'statusId', context)
  assertNonEmptyText(
    effect.status.stackingGroup,
    'stackingGroup',
    context,
  )
  if (
    !Number.isInteger(effect.status.maximumStacks)
    || effect.status.maximumStacks < 1
  ) {
    throw new Error(
      `${context} has invalid maximumStacks ${effect.status.maximumStacks}`,
    )
  }

  if (
    payload.type === 'periodic_damage'
    || payload.type === 'periodic_heal'
  ) {
    assertFiniteRange(
      payload.intervalSeconds,
      'intervalSeconds',
      context,
      Number.EPSILON,
    )
    assertFiniteRange(
      payload.type === 'periodic_damage'
        ? payload.damageMultiplierPerTick
        : payload.healingMultiplierPerTick,
      'periodic multiplier',
      context,
      0,
    )
  } else if (payload.type === 'shield') {
    assertFiniteRange(
      payload.amountMultiplier,
      'amountMultiplier',
      context,
      0,
    )
    if (payload.lethalProtectionId) {
      assertNonEmptyText(
        payload.lethalProtectionId,
        'lethalProtectionId',
        context,
      )
    }
  } else if (payload.type === 'attribute_modifier') {
    assertFiniteRange(payload.ratio, 'ratio', context, -1)
    assertNonEmptyText(payload.layer, 'modifier layer', context)
  } else if (payload.type === 'cooperative_mark') {
    assertFiniteRange(
      payload.damageMultiplierPerCharge,
      'damageMultiplierPerCharge',
      context,
      0,
    )
  }

  if (
    effect.applicationsPerTarget
    && (
      !Number.isInteger(effect.applicationsPerTarget.maximum)
      || effect.applicationsPerTarget.maximum < 1
    )
  ) {
    throw new Error(
      `${context} has invalid application maximum ${effect.applicationsPerTarget.maximum}`,
    )
  }
}
