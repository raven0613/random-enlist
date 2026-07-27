import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import {
  getActiveSkillConfig,
} from './combatConfigLookup.ts'
import {
  getStatusAttributeMultiplier,
  getStatusStackCount,
} from '../statuses/statusQueries.ts'
import type {
  CombatantState,
} from './combatTypes.ts'

function shouldPauseActiveSkill(
  combatant: CombatantState,
): boolean {
  const activeSkill = getActiveSkillConfig(combatant)

  return combatant.statuses.some(
    ({ payload }) =>
      payload.type === 'control'
      && activeSkill.controlAccumulation[payload.controlType]
        === 'reset_and_pause',
  )
}

export function advanceCombatantTimers(
  combatant: CombatantState,
  battleConfig: BattleConfig,
  controlEnded = false,
): CombatantState {
  if (!combatant.isAlive) {
    return combatant.currentAction === null
      ? combatant
      : {
          ...combatant,
          currentAction: null,
        }
  }

  const activeSkill = getActiveSkillConfig(combatant)
  const activeSkillCooldownSeconds =
    Math.max(
      Number.EPSILON,
      activeSkill.cooldownSeconds
      + (
        activeSkill.cooldownStatusModifier
          ? getStatusStackCount(
              combatant.statuses,
              activeSkill.cooldownStatusModifier.statusId,
            )
            * activeSkill.cooldownStatusModifier.secondsPerStack
          : 0
      ),
    )
    * combatant.passiveCombatProfile
      .activeSkillCooldownMultiplier
  const activeSkillProgress = shouldPauseActiveSkill(
    combatant,
  )
    ? combatant.activeSkillProgress
    : (() => {
        const nextProgress =
          combatant.activeSkillProgress
          + battleConfig.fixedStepSeconds
            / activeSkillCooldownSeconds

        return nextProgress >= 1 - Number.EPSILON
          ? 1
          : nextProgress
      })()
  const nextBasicAttackProgress =
    combatant.basicAttackProgress
    + combatant.stats.attacksPerSecond
      * getStatusAttributeMultiplier(
        combatant.statuses,
        'attacks_per_second',
      )
      * battleConfig.fixedStepSeconds

  return {
    ...combatant,
    basicAttackProgress:
      nextBasicAttackProgress >= 1 - Number.EPSILON
        ? 1
        : nextBasicAttackProgress,
    activeSkillProgress,
    currentAction: combatant.currentAction === null
      ? null
      : {
          ...combatant.currentAction,
          remainingSeconds: Math.max(
            0,
            combatant.currentAction.remainingSeconds
              - battleConfig.fixedStepSeconds,
          ),
        },
    actionLockRemainingSeconds: Math.max(
      controlEnded
        ? battleConfig.controlRecoveryActionIntervalSeconds
        : 0,
      combatant.actionLockRemainingSeconds
        - battleConfig.fixedStepSeconds,
      0,
    ),
  }
}

export function advanceSettlementCombatantEffects(
  combatant: CombatantState,
): CombatantState {
  if (!combatant.isAlive) {
    if (combatant.currentAction === null) {
      return combatant
    }

    return {
      ...combatant,
      currentAction: null,
    }
  }

  return {
    ...combatant,
    currentAction: null,
  }
}
