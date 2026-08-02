import type {
  ActiveSkillBaseDefinition,
  ActiveSkillBranch,
  ActiveSkillDefinition,
  ActiveSkillUpgradeDefinition,
} from '../../../configs/combat/activeSkills.ts'
import {
  applyActiveSkillUpgrade,
} from './applyActiveSkillUpgrade.ts'
import {
  assertFiniteRange,
  assertNonEmptyText,
} from './activeSkillValidationAssertions.ts'
import {
  validateActiveSkillEffect,
} from './validateActiveSkillEffect.ts'

const BRANCHES = ['A', 'B', 'C'] as const

function validateBase(
  base: ActiveSkillBaseDefinition,
  context: string,
): void {
  assertFiniteRange(
    base.cooldownSeconds,
    'cooldownSeconds',
    context,
    Number.EPSILON,
  )
  assertFiniteRange(
    base.castSeconds,
    'castSeconds',
    context,
    0,
  )
  assertFiniteRange(
    base.targeting.castRangeRatio,
    'castRangeRatio',
    context,
    Number.EPSILON,
    1,
  )

  if (base.targeting.maximumTargetHealthRatio !== undefined) {
    assertFiniteRange(
      base.targeting.maximumTargetHealthRatio,
      'maximumTargetHealthRatio',
      context,
      0,
      1,
    )
  }
  if (base.targeting.areaTargetRadius !== undefined) {
    assertFiniteRange(
      base.targeting.areaTargetRadius,
      'areaTargetRadius',
      context,
      Number.EPSILON,
    )
  }
  if (base.conditionalCast) {
    const condition = base.conditionalCast.condition

    if (condition.type === 'target_health_ratio_below') {
      assertFiniteRange(
        condition.ratio,
        'conditionalCast ratio',
        context,
        0,
        1,
      )
    } else if (
      condition.type === 'available_chain_targets_below'
    ) {
      assertFiniteRange(
        condition.searchRadius,
        'conditionalCast searchRadius',
        context,
        Number.EPSILON,
      )
      assertFiniteRange(
        condition.maximumTargets,
        'conditionalCast maximumTargets',
        context,
        1,
      )
      assertFiniteRange(
        condition.count,
        'conditionalCast count',
        context,
        1,
      )
    } else {
      assertNonEmptyText(
        condition.statusId,
        'conditionalCast statusId',
        context,
      )
      assertFiniteRange(
        condition.stacks,
        'conditionalCast stacks',
        context,
        1,
      )
    }
    assertFiniteRange(
      base.conditionalCast.castSeconds,
      'conditionalCast castSeconds',
      context,
      0,
    )
  }
  if (base.cooldownStatusModifier) {
    assertNonEmptyText(
      base.cooldownStatusModifier.statusId,
      'cooldown statusId',
      context,
    )
    assertFiniteRange(
      base.cooldownSeconds
        + base.cooldownStatusModifier.secondsPerStack,
      'modified cooldownSeconds',
      context,
      Number.EPSILON,
    )
  }

  if (base.delivery.type === 'projectile') {
    assertFiniteRange(
      base.delivery.speed,
      'projectile speed',
      context,
      Number.EPSILON,
    )
    assertFiniteRange(
      base.delivery.collisionWidth,
      'projectile collisionWidth',
      context,
      Number.EPSILON,
    )
    assertFiniteRange(
      base.delivery.maximumDistance,
      'projectile maximumDistance',
      context,
      Number.EPSILON,
    )
    assertFiniteRange(
      base.delivery.maximumLifetimeSeconds,
      'projectile maximumLifetimeSeconds',
      context,
      Number.EPSILON,
    )
    if (
      base.delivery.interception === 'pierce_valid_units'
      && base.delivery.maximumHits !== null
      && (
        !Number.isInteger(base.delivery.maximumHits)
        || base.delivery.maximumHits <= 0
      )
    ) {
      throw new Error(
        `${context} has invalid projectile maximumHits `
        + base.delivery.maximumHits,
      )
    }
  }

  if (base.effects.length === 0) {
    throw new Error(`${context} requires at least one effect`)
  }

  const requiredInitialTrigger = base.delivery.type === 'projectile'
    ? 'projectile_hit'
    : 'cast_complete'

  if (
    !base.effects.some(
      ({ trigger }) => trigger === requiredInitialTrigger,
    )
  ) {
    throw new Error(
      `${context} requires a ${requiredInitialTrigger} effect`,
    )
  }
  if (
    base.delivery.type === 'instant'
    && base.effects.some(
      ({ target }) =>
        (
          target.type === 'nearby_enemies'
          || target.type === 'nearby_allies'
        )
        && target.center === 'impact',
    )
  ) {
    throw new Error(
      `${context} cannot use impact-centered targets with instant delivery`,
    )
  }

  const effectIds = new Set<string>()

  for (const effect of base.effects) {
    if (effectIds.has(effect.effectId)) {
      throw new Error(
        `${context} has duplicate effect "${effect.effectId}"`,
      )
    }
    effectIds.add(effect.effectId)
    validateActiveSkillEffect(effect, context)
  }
}

function applyAndValidateUpgrade(
  current: ActiveSkillBaseDefinition,
  upgrade: ActiveSkillUpgradeDefinition | undefined,
  context: string,
): ActiveSkillBaseDefinition {
  if (!upgrade) {
    throw new Error(`${context} is missing its upgrade definition`)
  }

  const next = applyActiveSkillUpgrade(current, upgrade, context)

  validateBase(next, context)
  return next
}

function validateBranch(
  definition: ActiveSkillDefinition,
  level4: ActiveSkillBaseDefinition,
  branch: ActiveSkillBranch,
): void {
  const branchDefinition = definition.branches[branch]

  if (!branchDefinition) {
    throw new Error(
      `Active skill ${definition.id} is missing branch ${branch}`,
    )
  }

  const presentationContext =
    `Active skill ${definition.id} branch ${branch} presentation`

  for (const [field, value] of Object.entries(
    branchDefinition.presentation,
  )) {
    assertNonEmptyText(value, field, presentationContext)
  }

  let current = level4

  for (const level of [5, 6, 7, 8] as const) {
    const key = `level${level}` as const

    current = applyAndValidateUpgrade(
      current,
      branchDefinition[key],
      `Active skill ${definition.id} branch ${branch} level${level}`,
    )
  }
}

export function validateActiveSkillDefinitions(
  definitions: readonly ActiveSkillDefinition[],
): void {
  const skillIds = new Set<string>()

  for (const definition of definitions) {
    const context = `Active skill ${definition.id}`

    assertNonEmptyText(definition.id, 'id', 'Active skill')
    assertNonEmptyText(
      definition.displayName,
      'displayName',
      context,
    )
    assertNonEmptyText(definition.iconId, 'iconId', context)

    if (skillIds.has(definition.id)) {
      throw new Error(
        `Duplicate active skill definition "${definition.id}"`,
      )
    }

    skillIds.add(definition.id)
    validateBase(definition.base, `${context} level1`)

    let level4 = definition.base

    for (const level of [2, 3, 4] as const) {
      const key = `level${level}` as const

      level4 = applyAndValidateUpgrade(
        level4,
        definition.fixedUpgrades[key],
        `${context} level${level}`,
      )
    }

    for (const branch of BRANCHES) {
      validateBranch(definition, level4, branch)
    }
  }
}
