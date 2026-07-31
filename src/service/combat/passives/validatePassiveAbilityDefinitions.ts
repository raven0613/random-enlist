import type {
  PassiveAbilityDefinition,
  PassiveAbilityEffectDefinition,
  PassiveAbilityReactionAction,
} from '../../../configs/combat/passiveAbilities.ts'
import type {
  StatusDefinition,
} from '../../../configs/combat/statuses.ts'
import {
  applyPassiveAbilityUpgrade,
} from './applyPassiveAbilityUpgrade.ts'

function assertNonEmptyText(
  value: string,
  fieldName: string,
  context: string,
): void {
  if (value.trim().length === 0) {
    throw new Error(`${context} has empty ${fieldName}`)
  }
}

function assertFinitePositive(
  value: number,
  fieldName: string,
  context: string,
): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(
      `${context} has invalid ${fieldName} ${value}`,
    )
  }
}

function assertRatio(
  value: number,
  fieldName: string,
  context: string,
): void {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(
      `${context} has invalid ${fieldName} ${value}`,
    )
  }
}

function validateStatusDefinition(
  status: StatusDefinition,
  context: string,
): void {
  assertNonEmptyText(status.statusId, 'statusId', context)
  assertNonEmptyText(
    status.stackingGroup,
    'stackingGroup',
    context,
  )
  assertFinitePositive(
    status.durationSeconds,
    'durationSeconds',
    context,
  )

  if (
    !Number.isInteger(status.maximumStacks)
    || status.maximumStacks <= 0
  ) {
    throw new Error(
      `${context} has invalid maximumStacks ${status.maximumStacks}`,
    )
  }

  if (status.payload.type === 'attribute_modifier') {
    if (
      !Number.isFinite(status.payload.ratio)
      || status.payload.ratio <= -1
    ) {
      throw new Error(
        `${context} has invalid status ratio ${status.payload.ratio}`,
      )
    }
  } else if (status.payload.type === 'shield') {
    assertFinitePositive(
      status.payload.amountMultiplier,
      'amountMultiplier',
      context,
    )
  }
}

function validateReactionAction(
  action: PassiveAbilityReactionAction,
  context: string,
): void {
  switch (action.type) {
    case 'damage':
      assertFinitePositive(
        action.attackMultiplier,
        'attackMultiplier',
        context,
      )
      break
    case 'heal_max_health_ratio':
      assertRatio(
        action.maxHealthRatio,
        'maxHealthRatio',
        context,
      )
      break
    case 'apply_status':
      validateStatusDefinition(action.status, context)
      break
    case 'grant_active_skill_progress':
      assertRatio(action.ratio, 'ratio', context)
      if (
        action.minimumMovedTargets !== undefined
        && (
          !Number.isInteger(action.minimumMovedTargets)
          || action.minimumMovedTargets < 1
        )
      ) {
        throw new Error(`${context} has invalid minimumMovedTargets`)
      }
      break
    case 'apply_healing_ratio_shield':
      assertRatio(action.healingRatio, 'healingRatio', context)
      assertRatio(
        action.maximumHealthRatio,
        'maximumHealthRatio',
        context,
      )
      assertFinitePositive(
        action.durationSeconds,
        'durationSeconds',
        context,
      )
      assertNonEmptyText(action.statusId, 'statusId', context)
      break
  }
}

function validateEffect(
  effect: PassiveAbilityEffectDefinition,
  context: string,
): void {
  assertNonEmptyText(effect.effectId, 'effectId', context)

  switch (effect.type) {
    case 'stat_multiplier':
    case 'active_skill_cooldown_multiplier':
    case 'active_skill_damage_multiplier':
    case 'received_healing_multiplier':
      assertFinitePositive(
        effect.multiplier,
        'multiplier',
        context,
      )
      break
    case 'damage_multiplier':
      assertFinitePositive(
        effect.multiplier,
        'multiplier',
        context,
      )
      assertRatio(
        effect.condition.ratio,
        'condition ratio',
        context,
      )

      if (
        effect.damageKinds.length === 0
        || new Set(effect.damageKinds).size
          !== effect.damageKinds.length
      ) {
        throw new Error(
          `${context} has invalid damageKinds`,
        )
      }

      break
    case 'active_skill_progress_floor':
      assertRatio(effect.ratio, 'ratio', context)
      break
    case 'reaction': {
      if (effect.actions.length === 0) {
        throw new Error(`${context} has no reaction actions`)
      }

      const trigger = effect.trigger

      if (
        trigger.type === 'every_nth_basic_attack'
        && (
          !Number.isInteger(trigger.count)
          || trigger.count <= 1
        )
      ) {
        throw new Error(
          `${context} has invalid trigger count ${trigger.count}`,
        )
      }

      if (
        trigger.type
          === 'autonomous_movement_distance_reached'
      ) {
        assertFinitePositive(
          trigger.distance,
          'trigger distance',
          context,
        )
      }

      if (
        trigger.type === 'self_health_below_after_damage'
        || trigger.type
          === 'other_ally_health_below_after_damage'
      ) {
        assertRatio(
          trigger.healthRatio,
          'trigger healthRatio',
          context,
        )
      }

      if (
        trigger.type === 'other_ally_forced_displacement'
        || trigger.type === 'healing_threshold_crossed'
      ) {
        assertFinitePositive(
          trigger.internalCooldownSeconds,
          'internalCooldownSeconds',
          context,
        )
      }

      if (trigger.type === 'healing_threshold_crossed') {
        assertRatio(
          trigger.healthRatio,
          'trigger healthRatio',
          context,
        )
      }

      effect.actions.forEach((action, actionIndex) =>
        validateReactionAction(
          action,
          `${context} action ${actionIndex}`,
        )
      )
      break
    }
  }
}

function validateResolvedEffects(
  effects: readonly PassiveAbilityEffectDefinition[],
  context: string,
): void {
  if (effects.length === 0) {
    throw new Error(`${context} has no effects`)
  }

  const effectIds = effects.map(({ effectId }) => effectId)

  if (new Set(effectIds).size !== effectIds.length) {
    throw new Error(`${context} has duplicate effectId`)
  }

  const roles = effects.map(({ role }) => role)

  if (new Set(roles).size !== roles.length) {
    throw new Error(`${context} has duplicate effect role`)
  }

  effects.forEach((effect) =>
    validateEffect(
      effect,
      `${context} effect ${effect.effectId}`,
    )
  )
}

export function validatePassiveAbilityDefinitions(
  definitions: readonly PassiveAbilityDefinition[],
): void {
  const ids = definitions.map(({ id }) => id)

  if (new Set(ids).size !== ids.length) {
    const duplicateId = ids.find(
      (id, index) => ids.indexOf(id) !== index,
    )

    throw new Error(
      `Duplicate passive ability id ${duplicateId ?? 'unknown'}`,
    )
  }

  for (const definition of definitions) {
    const definitionContext =
      `Passive ability ${definition.id}`

    assertNonEmptyText(
      definition.id,
      'id',
      definitionContext,
    )
    assertNonEmptyText(
      definition.displayName,
      'displayName',
      definitionContext,
    )
    assertNonEmptyText(
      definition.iconId,
      'iconId',
      definitionContext,
    )

    let effects = definition.baseEffects

    validateResolvedEffects(
      effects,
      `${definitionContext} level1`,
    )

    for (const level of [2, 3, 4, 5] as const) {
      const levelKey = `level${level}` as const

      effects = applyPassiveAbilityUpgrade(
        effects,
        definition.upgrades[levelKey],
        `${definitionContext} ${levelKey}`,
      )
      validateResolvedEffects(
        effects,
        `${definitionContext} ${levelKey}`,
      )
    }
  }
}
