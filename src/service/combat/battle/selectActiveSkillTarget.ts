import type {
  ActiveSkillConfig,
} from '../../../configs/combat/activeSkills.ts'
import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import {
  TARGET_PRIORITIES,
} from '../../../configs/combat/targeting.ts'
import {
  getDistanceBetweenCombatantEdges,
} from './combatMath.ts'
import type {
  CombatantState,
} from './combatTypes.ts'
import {
  selectCombatTarget,
} from './selectCombatTarget.ts'

function selectLowestHealthAlly(
  source: CombatantState,
  combatants: readonly CombatantState[],
): CombatantState | null {
  let selected: CombatantState | null = null

  for (const candidate of combatants) {
    if (
      candidate.teamId !== source.teamId
      || !candidate.isAlive
      || candidate.currentHealth >= candidate.stats.health
    ) {
      continue
    }

    const candidateRatio =
      candidate.currentHealth / candidate.stats.health
    const selectedRatio = selected === null
      ? Number.POSITIVE_INFINITY
      : selected.currentHealth / selected.stats.health

    if (
      candidateRatio < selectedRatio
      || (
        candidateRatio === selectedRatio
        && candidate.instanceId.localeCompare(
          selected?.instanceId ?? '',
        ) < 0
      )
    ) {
      selected = candidate
    }
  }

  return selected
}

export function selectActiveSkillTarget(
  source: CombatantState,
  combatants: readonly CombatantState[],
  skill: ActiveSkillConfig,
): CombatantState | null {
  switch (skill.targetPriority) {
    case TARGET_PRIORITIES.nearestEnemy:
      return selectCombatTarget(
        {
          ...source,
          targetId: source.persistentSkillTargetId,
        },
        combatants,
        skill.targetPriority,
        skill.targetLockStrategy,
      )
    case TARGET_PRIORITIES.lowestHealthAlly:
      return selectLowestHealthAlly(source, combatants)
    case TARGET_PRIORITIES.self:
      return source.isAlive ? source : null
  }
}

export function isTargetInActiveSkillRange(
  source: CombatantState,
  target: CombatantState,
  skill: ActiveSkillConfig,
  battleConfig: BattleConfig,
): boolean {
  if (source.instanceId === target.instanceId) {
    return true
  }

  const battlefieldWidth =
    battleConfig.battlefieldMaximumX
    - battleConfig.battlefieldMinimumX

  return getDistanceBetweenCombatantEdges(source, target)
    <= battlefieldWidth * skill.castRangeRatio
}
