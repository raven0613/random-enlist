import type {
  ActiveSkillEffectDefinition,
} from '../../../configs/combat/activeSkills.ts'
import {
  assertFiniteRange,
  assertNonEmptyText,
} from './activeSkillValidationAssertions.ts'

type StatusCollectionEffect = Extract<
  ActiveSkillEffectDefinition,
  {
    readonly type:
      | 'consume_statuses_for_damage'
      | 'transfer_statuses'
  }
>

export function validateStatusCollectionEffect(
  effect: StatusCollectionEffect,
  context: string,
): void {
  assertNonEmptyText(effect.statusId, 'statusId', context)

  if (effect.type === 'consume_statuses_for_damage') {
    assertFiniteRange(
      effect.damageMultiplierPerSnapshotStack,
      'damageMultiplierPerSnapshotStack',
      context,
      0,
    )
    if (effect.defeatedTargetMultiplier !== undefined) {
      assertFiniteRange(
        effect.defeatedTargetMultiplier,
        'defeatedTargetMultiplier',
        context,
        0,
        1,
      )
    }
    return
  }

  for (const [field, value] of [
    ['maximumStacksToTransfer', effect.maximumStacksToTransfer],
    ['maximumTargetStacks', effect.maximumTargetStacks],
    ['maximumTransfers', effect.maximumTransfers],
  ] as const) {
    if (!Number.isInteger(value) || value < 1) {
      throw new Error(
        `${context} has invalid ${field} ${value}`,
      )
    }
  }
  assertFiniteRange(
    effect.durationSeconds,
    'durationSeconds',
    context,
    Number.EPSILON,
  )
}
