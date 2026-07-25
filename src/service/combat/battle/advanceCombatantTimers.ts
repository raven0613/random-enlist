import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import {
  getActiveSkillConfig,
} from './combatConfigLookup.ts'
import {
  getActiveSkillCooldownMultiplier,
} from './combatPassives.ts'
import {
  advanceControlEffects,
  hasControlEffect,
} from './controlEffects.ts'
import type {
  CombatantState,
} from './combatTypes.ts'

function shouldPauseActiveSkill(
  combatant: CombatantState,
): boolean {
  const activeSkill = getActiveSkillConfig(combatant)

  return combatant.controls.some(
    (control) =>
      activeSkill.controlAccumulation[control.type]
      === 'reset_and_pause',
  )
}

export function advanceCombatantTimers(
  combatant: CombatantState,
  battleConfig: BattleConfig,
): CombatantState {
  if (!combatant.isAlive) {
    return combatant.currentAction === null
      ? combatant
      : {
          ...combatant,
          currentAction: null,
        }
  }

  const hadControl = hasControlEffect(combatant.controls)
  const controls = advanceControlEffects(
    combatant.controls,
    battleConfig.fixedStepSeconds,
  )
  const controlEnded =
    hadControl && !hasControlEffect(controls)
  const withAdvancedControls = {
    ...combatant,
    controls,
  }
  const activeSkill = getActiveSkillConfig(combatant)
  const activeSkillCooldownSeconds =
    activeSkill.cooldownSeconds
    * getActiveSkillCooldownMultiplier(combatant)
  const activeSkillProgress = shouldPauseActiveSkill(
    withAdvancedControls,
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
      * battleConfig.fixedStepSeconds

  return {
    ...withAdvancedControls,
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
  battleConfig: BattleConfig,
): CombatantState {
  if (!combatant.isAlive) {
    if (
      combatant.currentAction === null
      && combatant.controls.length === 0
    ) {
      return combatant
    }

    return {
      ...combatant,
      controls: [],
      currentAction: null,
    }
  }

  return {
    ...combatant,
    controls: advanceControlEffects(
      combatant.controls,
      battleConfig.fixedStepSeconds,
    ),
    currentAction: null,
  }
}
