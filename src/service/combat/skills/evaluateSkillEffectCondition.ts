import type {
  ActiveSkillEffectCondition,
} from '../../../configs/combat/activeSkills.ts'
import type {
  CombatDamageResult,
  CombatantState,
} from '../battle/combatTypes.ts'
import {
  getNegativeStatusCategories,
} from '../statuses/statusCategories.ts'

interface EvaluateSkillEffectConditionInput {
  readonly condition: ActiveSkillEffectCondition
  readonly damageResults: readonly CombatDamageResult[]
  readonly hitTargetIds: readonly string[]
  readonly target: CombatantState
  readonly initialTarget: CombatantState
  readonly source: CombatantState | null
  readonly initialSource: CombatantState | null
  readonly sourceStatusStacks: Readonly<Record<string, number>>
}

export function evaluateSkillEffectCondition({
  condition,
  damageResults,
  hitTargetIds,
  target,
  initialTarget,
  source,
  initialSource,
  sourceStatusStacks,
}: EvaluateSkillEffectConditionInput): boolean {
  switch (condition.type) {
    case 'target_health_ratio_below':
      return target.currentHealth / target.stats.health
        < condition.ratio
    case 'target_initial_health_ratio_below':
      return initialTarget.currentHealth
        / initialTarget.stats.health < condition.ratio
    case 'target_missing_health_ratio_at_least':
      return 1 - target.currentHealth / target.stats.health
        >= condition.ratio
    case 'hit_count_at_least':
      return new Set(hitTargetIds).size >= condition.count
    case 'hit_count_below':
      return new Set(hitTargetIds).size < condition.count
    case 'target_status_category_count_at_least':
      return getNegativeStatusCategories(target.statuses).size
        >= condition.count
    case 'target_initial_status_category_count_at_least':
      return getNegativeStatusCategories(
        initialTarget.statuses,
      ).size >= condition.count
    case 'actual_health_damage_greater_than':
      return damageResults.some(
        ({ actualHealthDamage }) =>
          actualHealthDamage > condition.amount,
      )
    case 'target_status_exists':
      return target.statuses.some(
        ({ statusId }) => statusId === condition.statusId,
      )
    case 'target_status_missing':
      return target.statuses.every(
        ({ statusId }) => statusId !== condition.statusId,
      )
    case 'target_status_stacks_at_least':
      return target.statuses
        .filter(
          ({ sourceId, statusId }) =>
            statusId === condition.statusId
            && (
              condition.source === 'any'
              || sourceId === source?.instanceId
            ),
        )
        .reduce((total, status) => total + status.stacks, 0)
        >= condition.stacks
    case 'target_initial_status_stacks_at_least':
      return initialTarget.statuses
        .filter(
          ({ sourceId, statusId }) =>
            statusId === condition.statusId
            && (
              condition.source === 'any'
              || sourceId === source?.instanceId
            ),
        )
        .reduce((total, status) => total + status.stacks, 0)
        >= condition.stacks
    case 'source_status_exists':
      return source?.statuses.some(
        ({ statusId }) => statusId === condition.statusId,
      ) ?? false
    case 'source_status_missing':
      return source?.statuses.every(
        ({ statusId }) => statusId !== condition.statusId,
      ) ?? true
    case 'source_initial_status_exists':
      return initialSource?.statuses.some(
        ({ statusId }) => statusId === condition.statusId,
      ) ?? false
    case 'source_status_stacks_at_least':
      return (source?.statuses
        .filter(
          ({ statusId }) => statusId === condition.statusId,
        )
        .reduce((total, status) => total + status.stacks, 0)
        ?? 0)
        >= condition.stacks
    case 'source_snapshot_status_stacks_at_least':
      return (
        sourceStatusStacks[condition.statusId] ?? 0
      ) >= condition.stacks
    case 'all':
      return condition.conditions.every(
        (nestedCondition) =>
          evaluateSkillEffectCondition({
            condition: nestedCondition,
            damageResults,
            hitTargetIds,
            source,
            initialSource,
            sourceStatusStacks,
            target,
            initialTarget,
          }),
      )
    case 'any':
      return condition.conditions.some(
        (nestedCondition) =>
          evaluateSkillEffectCondition({
            condition: nestedCondition,
            damageResults,
            hitTargetIds,
            source,
            initialSource,
            sourceStatusStacks,
            target,
            initialTarget,
          }),
      )
  }
}
