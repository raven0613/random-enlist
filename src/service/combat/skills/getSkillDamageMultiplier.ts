import type {
  ActiveSkillEffectDefinition,
} from '../../../configs/combat/activeSkills.ts'
import type {
  CombatantState,
} from '../battle/combatTypes.ts'
import {
  getNegativeStatusCategories,
} from '../statuses/statusCategories.ts'

export function getSkillDamageMultiplier(
  effect: Extract<
    ActiveSkillEffectDefinition,
    { readonly type: 'damage' }
  >,
  target: CombatantState,
  sourceId: string,
  hitTargetCount: number,
  targetIndex: number,
  sourceStatusStacks: Readonly<Record<string, number>>,
  impactTarget: CombatantState | null,
): number {
  let multiplier = effect.damageMultiplier

  for (const scaling of effect.scalings ?? []) {
    switch (scaling.type) {
      case 'target_missing_health': {
        const missingHealthRatio =
          1 - target.currentHealth / target.stats.health
        const additionalMultiplier = Math.min(
          scaling.maximumAdditionalMultiplier,
          missingHealthRatio
            * scaling.additionalMultiplierAtZeroHealth,
        )

        multiplier *= 1 + additionalMultiplier
        break
      }
      case 'target_status_stacks': {
        const stacks = target.statuses
          .filter(
            (status) =>
              status.statusId === scaling.statusId
              && (
                scaling.source === 'any'
                || status.sourceId === sourceId
              ),
          )
          .reduce(
            (total, status) => total + status.stacks,
            0,
          )

        multiplier *= 1
          + stacks * scaling.multiplierPerStack
        break
      }
      case 'hit_count':
        multiplier *= 1
          + Math.min(
            hitTargetCount,
            scaling.maximumHits,
          ) * scaling.multiplierPerHit
        break
      case 'target_order':
        multiplier *= scaling.multipliers[targetIndex] ?? 0
        break
      case 'missing_hit_count':
        multiplier *= Math.max(
          0,
          scaling.expectedHits - hitTargetCount,
        ) * scaling.multiplierPerMissing
        break
      case 'source_snapshot_status_threshold':
        if (
          (sourceStatusStacks[scaling.statusId] ?? 0)
          >= scaling.minimumStacks
        ) {
          multiplier *= scaling.multiplier
        }
        break
      case 'distance_to_impact':
        if (
          impactTarget
          && Math.abs(
            target.positionX - impactTarget.positionX,
          ) <= scaling.radius
        ) {
          multiplier *= scaling.multiplier
        }
        break
      case 'target_status_categories':
        multiplier += Math.min(
          getNegativeStatusCategories(target.statuses).size,
          scaling.maximumCategories,
        ) * scaling.multiplierPerCategory
        break
    }
  }

  return multiplier
}
