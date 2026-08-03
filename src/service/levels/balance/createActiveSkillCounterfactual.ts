import type {
  ActiveSkillBaseDefinition,
  ActiveSkillBranch,
  ActiveSkillDefinition,
  ActiveSkillEffectCondition,
  ActiveSkillEffectDefinition,
  ActiveSkillEffectTarget,
  ActiveSkillFixedUpgrades,
} from '../../../configs/combat/activeSkills.ts'
import type {
  StatusDefinition,
  StatusPayload,
} from '../../../configs/combat/statuses.ts'
import {
  applyActiveSkillUpgrade,
} from '../../combat/skills/applyActiveSkillUpgrade.ts'

export type ActiveSkillCounterfactualProfile =
  | { readonly type: 'magnitude'; readonly ratio: number }
  | { readonly type: 'cadence'; readonly ratio: number }
  | {
      readonly type: 'coverage'
      readonly countIncrease: number
      readonly ratio: number
    }
  | { readonly type: 'control'; readonly ratio: number }
  | { readonly type: 'unconditional' }
  | {
      readonly type: 'requirements'
      readonly countReduction: number
    }

interface CreateActiveSkillCounterfactualInput {
  readonly branch: ActiveSkillBranch
  readonly definition: ActiveSkillDefinition
  readonly level: number
  readonly profile: ActiveSkillCounterfactualProfile
}

const EMPTY_FIXED_UPGRADES = {
  level2: {},
  level3: {},
  level4: {},
} as const satisfies ActiveSkillFixedUpgrades

function assertPositiveRatio(
  ratio: number,
  profileType: string,
): void {
  if (!Number.isFinite(ratio) || ratio <= 0) {
    throw new Error(
      `Active skill ${profileType} counterfactual requires a positive ratio: ${ratio}`,
    )
  }
}

function resolveBase(
  definition: ActiveSkillDefinition,
  level: number,
  branch: ActiveSkillBranch,
): ActiveSkillBaseDefinition {
  let base = definition.base

  for (const fixedLevel of [2, 3, 4] as const) {
    if (fixedLevel > level) break
    base = applyActiveSkillUpgrade(
      base,
      definition.fixedUpgrades[`level${fixedLevel}`],
      `Counterfactual ${definition.id} level${fixedLevel}`,
    )
  }

  for (const branchLevel of [5, 6, 7, 8] as const) {
    if (branchLevel > level) break
    base = applyActiveSkillUpgrade(
      base,
      definition.branches[branch][`level${branchLevel}`],
      `Counterfactual ${definition.id} ${branch} level${branchLevel}`,
    )
  }

  return base
}

function multiplySignedRatio(
  value: number,
  ratio: number,
): number {
  return value < 0
    ? Math.max(-0.95, value * ratio)
    : value * ratio
}

function transformMagnitudePayload(
  payload: StatusPayload,
  ratio: number,
): StatusPayload {
  switch (payload.type) {
    case 'periodic_damage':
      return {
        ...payload,
        damageMultiplierPerTick:
          payload.damageMultiplierPerTick * ratio,
      }
    case 'periodic_heal':
      return {
        ...payload,
        healingMultiplierPerTick:
          payload.healingMultiplierPerTick * ratio,
      }
    case 'shield':
      return {
        ...payload,
        amountMultiplier: payload.amountMultiplier * ratio,
        absoluteAmount: payload.absoluteAmount === undefined
          ? undefined
          : payload.absoluteAmount * ratio,
      }
    case 'attribute_modifier':
      return {
        ...payload,
        ratio: multiplySignedRatio(payload.ratio, ratio),
      }
    case 'cooperative_mark':
      return {
        ...payload,
        damageMultiplierPerCharge:
          payload.damageMultiplierPerCharge * ratio,
        completionVulnerabilityRatio:
          payload.completionVulnerabilityRatio === undefined
            ? undefined
            : payload.completionVulnerabilityRatio * ratio,
        consumerProgressRatio:
          payload.consumerProgressRatio === undefined
            ? undefined
            : payload.consumerProgressRatio * ratio,
      }
    case 'control':
    case 'marker':
      return payload
  }
}

function transformMagnitudeEffect(
  effect: ActiveSkillEffectDefinition,
  ratio: number,
): ActiveSkillEffectDefinition {
  switch (effect.type) {
    case 'damage':
      return {
        ...effect,
        damageMultiplier: effect.damageMultiplier * ratio,
      }
    case 'heal':
      return {
        ...effect,
        amountMultiplier: effect.amountMultiplier * ratio,
      }
    case 'heal_max_health_ratio':
      return {
        ...effect,
        maxHealthRatio: Math.min(1, effect.maxHealthRatio * ratio),
      }
    case 'heal_from_damage':
      return {
        ...effect,
        actualHealthDamageRatio:
          effect.actualHealthDamageRatio * ratio,
        maximumSourceAttackMultiplier:
          effect.maximumSourceAttackMultiplier * ratio,
      }
    case 'apply_status':
      return {
        ...effect,
        status: {
          ...effect.status,
          payload: transformMagnitudePayload(
            effect.status.payload,
            ratio,
          ),
        },
      }
    case 'forced_displacement':
      return {
        ...effect,
        collisionDamage: effect.collisionDamage
          ? {
              ...effect.collisionDamage,
              damageMultiplier:
                effect.collisionDamage.damageMultiplier * ratio,
            }
          : undefined,
      }
    case 'create_damage_area':
      return {
        ...effect,
        damageMultiplierPerTick:
          effect.damageMultiplierPerTick * ratio,
      }
    case 'consume_statuses_for_damage':
      return {
        ...effect,
        damageMultiplierPerSnapshotStack:
          effect.damageMultiplierPerSnapshotStack * ratio,
      }
    case 'refund_active_skill_cooldown':
    case 'move_source_to_target':
    case 'remove_status':
    case 'launch_projectile':
    case 'transfer_statuses':
    case 'extend_status_durations':
      return effect
  }
}

function transformCoverageTarget(
  target: ActiveSkillEffectTarget,
  ratio: number,
  countIncrease: number,
): ActiveSkillEffectTarget {
  switch (target.type) {
    case 'nearby_enemies':
    case 'nearby_allies':
      return { ...target, radius: target.radius * ratio }
    case 'chain_enemies':
      return {
        ...target,
        maximumTargets: target.maximumTargets + countIncrease,
        searchRadius: target.searchRadius * ratio,
      }
    case 'nearby_allies_by_health':
      return {
        ...target,
        radius: target.radius * ratio,
        count: target.count + countIncrease,
      }
    case 'nearest_enemy_to_hit_target':
      return {
        ...target,
        maximumDistance: target.maximumDistance * ratio,
      }
    case 'source':
    case 'selected_target':
    case 'hit_targets':
    case 'all_allies':
    case 'lowest_health_ally':
    case 'source_and_lowest_other_ally':
    case 'enemies_between_source_and_selected_target':
    case 'last_hit_target':
    case 'closest_hit_target_to_impact':
      return target
  }
}

function transformCoverageEffect(
  effect: ActiveSkillEffectDefinition,
  ratio: number,
  countIncrease: number,
): ActiveSkillEffectDefinition {
  const target = transformCoverageTarget(
    effect.target,
    ratio,
    countIncrease,
  )

  switch (effect.type) {
    case 'create_damage_area':
      return { ...effect, target, radius: effect.radius * ratio }
    case 'transfer_statuses':
      return {
        ...effect,
        target,
        maximumTransfers: effect.maximumTransfers + countIncrease,
        maximumStacksToTransfer:
          effect.maximumStacksToTransfer + countIncrease,
      }
    case 'extend_status_durations':
      return {
        ...effect,
        target,
        maximumStatuses: effect.maximumStatuses + countIncrease,
      }
    default:
      return { ...effect, target }
  }
}

function isControlStatus(status: StatusDefinition): boolean {
  return status.tags.includes('control')
    || (
      status.payload.type === 'attribute_modifier'
      && (
        status.payload.attribute === 'movement_speed'
        || status.payload.attribute === 'attacks_per_second'
        || status.payload.attribute === 'basic_attack_damage_dealt'
      )
    )
}

function transformControlEffect(
  effect: ActiveSkillEffectDefinition,
  ratio: number,
): ActiveSkillEffectDefinition {
  if (effect.type === 'forced_displacement') {
    return { ...effect, distance: effect.distance * ratio }
  }

  if (effect.type === 'extend_status_durations') {
    return { ...effect, seconds: effect.seconds * ratio }
  }

  if (
    effect.type !== 'apply_status'
    || !isControlStatus(effect.status)
  ) {
    return effect
  }

  const payload = effect.status.payload

  return {
    ...effect,
    status: {
      ...effect.status,
      durationSeconds: effect.status.durationSeconds * ratio,
      payload: payload.type === 'attribute_modifier'
        ? {
            ...payload,
            ratio: multiplySignedRatio(payload.ratio, ratio),
          }
        : payload,
    },
  }
}

function removeCondition(
  condition: ActiveSkillEffectCondition | undefined,
): undefined {
  void condition
  return undefined
}

function transformRequirementsEffect(
  effect: ActiveSkillEffectDefinition,
  countReduction: number,
): ActiveSkillEffectDefinition {
  if (effect.type !== 'extend_status_durations') {
    return effect
  }

  return {
    ...effect,
    minimumStatusCategories: Math.max(
      0,
      effect.minimumStatusCategories - countReduction,
    ),
  }
}

function transformBase(
  base: ActiveSkillBaseDefinition,
  profile: ActiveSkillCounterfactualProfile,
): ActiveSkillBaseDefinition {
  switch (profile.type) {
    case 'magnitude':
      assertPositiveRatio(profile.ratio, profile.type)
      return {
        ...base,
        effects: base.effects.map((effect) =>
          transformMagnitudeEffect(effect, profile.ratio)
        ),
      }
    case 'cadence':
      assertPositiveRatio(profile.ratio, profile.type)
      return {
        ...base,
        cooldownSeconds: base.cooldownSeconds * profile.ratio,
        castSeconds: base.castSeconds * profile.ratio,
        conditionalCast: base.conditionalCast
          ? {
              ...base.conditionalCast,
              castSeconds:
                base.conditionalCast.castSeconds * profile.ratio,
            }
          : undefined,
      }
    case 'coverage':
      assertPositiveRatio(profile.ratio, profile.type)
      if (
        !Number.isInteger(profile.countIncrease)
        || profile.countIncrease < 1
      ) {
        throw new Error(
          `Active skill coverage counterfactual requires a positive count increase: ${profile.countIncrease}`,
        )
      }
      return {
        ...base,
        targeting: {
          ...base.targeting,
          areaTargetRadius:
            base.targeting.areaTargetRadius === undefined
              ? undefined
              : base.targeting.areaTargetRadius * profile.ratio,
        },
        effects: base.effects.map((effect) =>
          transformCoverageEffect(
            effect,
            profile.ratio,
            profile.countIncrease,
          )
        ),
      }
    case 'control':
      assertPositiveRatio(profile.ratio, profile.type)
      return {
        ...base,
        effects: base.effects.map((effect) =>
          transformControlEffect(effect, profile.ratio)
        ),
      }
    case 'unconditional':
      return {
        ...base,
        conditionalCast: undefined,
        effects: base.effects.map((effect) => ({
          ...effect,
          condition: removeCondition(effect.condition),
        })),
      }
    case 'requirements':
      if (
        !Number.isInteger(profile.countReduction)
        || profile.countReduction < 1
      ) {
        throw new Error(
          `Active skill requirements counterfactual requires a positive count reduction: ${profile.countReduction}`,
        )
      }
      return {
        ...base,
        effects: base.effects.map((effect) =>
          transformRequirementsEffect(
            effect,
            profile.countReduction,
          )
        ),
      }
  }
}

export function createActiveSkillCounterfactual({
  branch,
  definition,
  level,
  profile,
}: CreateActiveSkillCounterfactualInput): ActiveSkillDefinition {
  const base = transformBase(
    resolveBase(definition, level, branch),
    profile,
  )
  const createBranch = (candidateBranch: ActiveSkillBranch) => ({
    presentation: definition.branches[candidateBranch].presentation,
    level5: {},
    level6: {},
    level7: {},
    level8: {},
  })

  return {
    id: definition.id,
    displayName: definition.displayName,
    iconId: definition.iconId,
    base,
    fixedUpgrades: EMPTY_FIXED_UPGRADES,
    branches: {
      A: createBranch('A'),
      B: createBranch('B'),
      C: createBranch('C'),
    },
  }
}
