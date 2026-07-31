import type {
  ActiveSkillEffectDefinition,
} from '../../../configs/combat/activeSkills.ts'
import type {
  CombatantState,
} from '../battle/combatTypes.ts'
import {
  getNegativeStatusCategories,
  isExtendableNegativeStatus,
} from '../statuses/statusCategories.ts'

type ExtensionEffect = Extract<
  ActiveSkillEffectDefinition,
  { readonly type: 'extend_status_durations' }
>

export function extendSkillStatusDurations(
  combatants: readonly CombatantState[],
  targetId: string,
  effect: ExtensionEffect,
): readonly CombatantState[] {
  const target = combatants.find(
    ({ instanceId }) => instanceId === targetId,
  )

  if (
    !target
    || getNegativeStatusCategories(target.statuses).size
      < effect.minimumStatusCategories
  ) {
    return combatants
  }

  const selectedIds = new Set(
    [...target.statuses]
      .filter(isExtendableNegativeStatus)
      .sort(
        (first, second) =>
          first.remainingSeconds - second.remainingSeconds
          || first.statusId.localeCompare(second.statusId)
          || first.sourceId.localeCompare(second.sourceId)
          || first.id.localeCompare(second.id),
      )
      .slice(0, effect.maximumStatuses)
      .map(({ id }) => id),
  )

  return combatants.map((combatant) =>
    combatant.instanceId !== targetId
      ? combatant
      : {
          ...combatant,
          statuses: combatant.statuses.map((status) =>
            selectedIds.has(status.id)
              ? {
                  ...status,
                  remainingSeconds: Math.min(
                    status.maximumRemainingSeconds
                      ?? status.remainingSeconds,
                    status.remainingSeconds + effect.seconds,
                  ),
                }
              : status
          ),
        }
  )
}
