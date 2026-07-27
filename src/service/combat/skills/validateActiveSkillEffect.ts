import type {
  ActiveSkillEffectCondition,
  ActiveSkillEffectDefinition,
} from '../../../configs/combat/activeSkills.ts'
import {
  assertFiniteRange,
  assertNonEmptyText,
} from './activeSkillValidationAssertions.ts'
import {
  validateStatusCollectionEffect,
} from './validateStatusCollectionEffect.ts'

function validateEffectCondition(
  condition: ActiveSkillEffectCondition,
  context: string,
): void {
  switch (condition.type) {
    case 'target_health_ratio_below':
    case 'target_initial_health_ratio_below':
    case 'target_missing_health_ratio_at_least':
      assertFiniteRange(
        condition.ratio,
        'condition ratio',
        context,
        0,
        1,
      )
      return
    case 'hit_count_at_least':
    case 'hit_count_below':
      if (!Number.isInteger(condition.count) || condition.count < 1) {
        throw new Error(
          `${context} has invalid condition count ${condition.count}`,
        )
      }
      return
    case 'actual_health_damage_greater_than':
      assertFiniteRange(
        condition.amount,
        'condition amount',
        context,
        0,
      )
      return
    case 'target_status_exists':
    case 'target_status_missing':
    case 'source_status_exists':
    case 'source_status_missing':
    case 'source_initial_status_exists':
      assertNonEmptyText(
        condition.statusId,
        'condition statusId',
        context,
      )
      return
    case 'source_status_stacks_at_least':
    case 'source_snapshot_status_stacks_at_least':
      assertNonEmptyText(
        condition.statusId,
        'condition statusId',
        context,
      )
      if (!Number.isInteger(condition.stacks) || condition.stacks < 1) {
        throw new Error(
          `${context} has invalid condition stacks ${condition.stacks}`,
        )
      }
      return
    case 'target_status_stacks_at_least':
    case 'target_initial_status_stacks_at_least':
      assertNonEmptyText(
        condition.statusId,
        'condition statusId',
        context,
      )
      if (
        !Number.isInteger(condition.stacks)
        || condition.stacks < 1
      ) {
        throw new Error(
          `${context} has invalid condition stacks ${condition.stacks}`,
        )
      }
      return
    case 'all':
    case 'any':
      if (condition.conditions.length === 0) {
        throw new Error(
          `${context} requires at least one nested condition`,
        )
      }
      condition.conditions.forEach((nested) =>
        validateEffectCondition(nested, context)
      )
  }
}

function validateEffectTarget(
  effect: ActiveSkillEffectDefinition,
  context: string,
): void {
  if (
    effect.target.type === 'nearby_enemies'
    || effect.target.type === 'nearby_allies'
  ) {
    assertFiniteRange(
      effect.target.radius,
      'target radius',
      context,
      Number.EPSILON,
    )
  }

  if (effect.target.type === 'nearby_allies_by_health') {
    assertFiniteRange(
      effect.target.radius,
      'target radius',
      context,
      Number.EPSILON,
    )
    if (
      !Number.isInteger(effect.target.skip)
      || effect.target.skip < 0
      || !Number.isInteger(effect.target.count)
      || effect.target.count < 1
    ) {
      throw new Error(
        `${context} has invalid health-ranked target slice`,
      )
    }
  }

  if (effect.target.type === 'chain_enemies') {
    assertFiniteRange(
      effect.target.searchRadius,
      'chain searchRadius',
      context,
      Number.EPSILON,
    )
    if (
      !Number.isInteger(effect.target.maximumTargets)
      || effect.target.maximumTargets < 1
    ) {
      throw new Error(
        `${context} has invalid chain maximumTargets`,
      )
    }
  }

  if (effect.target.type === 'nearest_enemy_to_hit_target') {
    assertFiniteRange(
      effect.target.maximumDistance,
      'target maximumDistance',
      context,
      Number.EPSILON,
    )
  }
}

function validateDamageEffect(
  effect: Extract<
    ActiveSkillEffectDefinition,
    { readonly type: 'damage' }
  >,
  context: string,
): void {
  assertFiniteRange(
    effect.damageMultiplier,
    'damageMultiplier',
    context,
    0,
  )

  for (const scaling of effect.scalings ?? []) {
    if (scaling.type === 'target_missing_health') {
      assertFiniteRange(
        scaling.additionalMultiplierAtZeroHealth,
        'additionalMultiplierAtZeroHealth',
        context,
        0,
      )
      assertFiniteRange(
        scaling.maximumAdditionalMultiplier,
        'maximumAdditionalMultiplier',
        context,
        0,
      )
    } else if (scaling.type === 'target_status_stacks') {
      assertNonEmptyText(
        scaling.statusId,
        'scaling statusId',
        context,
      )
      assertFiniteRange(
        scaling.multiplierPerStack,
        'multiplierPerStack',
        context,
        0,
      )
    } else if (scaling.type === 'hit_count') {
      assertFiniteRange(scaling.multiplierPerHit, 'multiplierPerHit', context, 0)
      assertFiniteRange(scaling.maximumHits, 'maximumHits', context, 1)
    } else if (scaling.type === 'target_order') {
      if (scaling.multipliers.length === 0) {
        throw new Error(`${context} requires target-order multipliers`)
      }
      scaling.multipliers.forEach((value) =>
        assertFiniteRange(value, 'target-order multiplier', context, 0)
      )
    } else if (scaling.type === 'missing_hit_count') {
      assertFiniteRange(scaling.expectedHits, 'expectedHits', context, 1)
      assertFiniteRange(
        scaling.multiplierPerMissing,
        'multiplierPerMissing',
        context,
        0,
      )
    } else if (
      scaling.type === 'source_snapshot_status_threshold'
    ) {
      assertNonEmptyText(scaling.statusId, 'scaling statusId', context)
      assertFiniteRange(scaling.minimumStacks, 'minimumStacks', context, 1)
      assertFiniteRange(scaling.multiplier, 'multiplier', context, 0)
    } else {
      assertFiniteRange(scaling.radius, 'impact radius', context, 0)
      assertFiniteRange(scaling.multiplier, 'impact multiplier', context, 0)
    }
  }
}

function validateStatusEffect(
  effect: Extract<
    ActiveSkillEffectDefinition,
    { readonly type: 'apply_status' }
  >,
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

export function validateActiveSkillEffect(
  effect: ActiveSkillEffectDefinition,
  context: string,
): void {
  const effectContext = `${context} effect "${effect.effectId}"`

  assertNonEmptyText(effect.effectId, 'effectId', context)
  validateEffectTarget(effect, effectContext)

  const requiresStatusId = [
    'status_reaches_max_stacks',
    'status_expired',
    'periodic_tick',
  ].includes(effect.trigger)
  const permitsStatusId =
    requiresStatusId || effect.trigger === 'target_defeated'

  if (requiresStatusId && effect.triggerStatusId === undefined) {
    throw new Error(
      `${effectContext} requires triggerStatusId`,
    )
  }
  if (!permitsStatusId && effect.triggerStatusId !== undefined) {
    throw new Error(
      `${effectContext} cannot use triggerStatusId with ${effect.trigger}`,
    )
  }
  if (effect.triggerStatusId) {
    assertNonEmptyText(
      effect.triggerStatusId,
      'triggerStatusId',
      effectContext,
    )
  }
  if (effect.condition) {
    validateEffectCondition(effect.condition, effectContext)
  }
  if (effect.projectileStage) {
    assertNonEmptyText(
      effect.projectileStage,
      'projectileStage',
      effectContext,
    )
  }

  switch (effect.type) {
    case 'damage':
      validateDamageEffect(effect, effectContext)
      return
    case 'apply_status':
      validateStatusEffect(effect, effectContext)
      return
    case 'heal_max_health_ratio':
      assertFiniteRange(
        effect.maxHealthRatio,
        'maxHealthRatio',
        effectContext,
        0,
        1,
      )
      return
    case 'heal':
      assertFiniteRange(
        effect.amountMultiplier,
        'amountMultiplier',
        effectContext,
        0,
      )
      if (effect.targetHealthBonus) {
        assertFiniteRange(
          effect.targetHealthBonus.belowRatio,
          'targetHealthBonus belowRatio',
          effectContext,
          0,
          1,
        )
        assertFiniteRange(
          effect.targetHealthBonus.multiplier,
          'targetHealthBonus multiplier',
          effectContext,
          0,
        )
      }
      return
    case 'heal_from_damage':
      assertFiniteRange(
        effect.actualHealthDamageRatio,
        'actualHealthDamageRatio',
        effectContext,
        0,
      )
      assertFiniteRange(
        effect.maximumSourceAttackMultiplier,
        'maximumSourceAttackMultiplier',
        effectContext,
        0,
      )
      return
    case 'forced_displacement':
      assertFiniteRange(
        effect.distance,
        'distance',
        effectContext,
        0,
      )
      if (effect.collisionDamage) {
        assertFiniteRange(
          effect.collisionDamage.damageMultiplier,
          'collision damageMultiplier',
          effectContext,
          0,
        )
      }
      return
    case 'refund_active_skill_cooldown':
      assertFiniteRange(
        effect.refund.type === 'seconds'
          ? effect.refund.seconds
          : effect.refund.ratio,
        'refund',
        effectContext,
        0,
        effect.refund.type === 'cooldown_ratio'
          ? 1
          : Number.POSITIVE_INFINITY,
      )
      return
    case 'remove_status':
      assertNonEmptyText(
        effect.statusId,
        'statusId',
        effectContext,
      )
      return
    case 'launch_projectile':
      assertNonEmptyText(
        effect.spawnedProjectileStage,
        'spawnedProjectileStage',
        effectContext,
      )
      return
    case 'create_damage_area':
      assertFiniteRange(effect.radius, 'radius', effectContext, 0)
      assertFiniteRange(
        effect.durationSeconds,
        'durationSeconds',
        effectContext,
        Number.EPSILON,
      )
      assertFiniteRange(
        effect.intervalSeconds,
        'intervalSeconds',
        effectContext,
        Number.EPSILON,
      )
      assertFiniteRange(
        effect.damageMultiplierPerTick,
        'damageMultiplierPerTick',
        effectContext,
        0,
      )
      return
    case 'consume_statuses_for_damage':
    case 'transfer_statuses':
      validateStatusCollectionEffect(effect, effectContext)
      return
    case 'move_source_to_target':
      return
  }
}
