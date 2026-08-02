import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import {
  getActiveSkillConfig,
  getBasicAttackConfig,
} from './combatConfigLookup.ts'
import {
  getBasicAttackRange,
  getDistanceBetweenCombatantEdges,
} from './combatMath.ts'
import type {
  CombatantState,
} from './combatTypes.ts'
import {
  createCombatantMovement,
} from './combatMovement.ts'
import type {
  CombatantMovement,
} from './combatMovement.ts'
import {
  isTargetInActiveSkillRange,
  selectActiveSkillTarget,
} from './selectActiveSkillTarget.ts'
import {
  selectCombatTarget,
} from './selectCombatTarget.ts'
import {
  getStatusAttributeMultiplier,
  hasControlStatus,
} from '../statuses/statusQueries.ts'

export function assignBasicAttackTarget(
  combatant: CombatantState,
  combatants: readonly CombatantState[],
): CombatantState {
  if (!combatant.isAlive) {
    return combatant.targetId === null
      ? combatant
      : {
          ...combatant,
          targetId: null,
        }
  }

  const attack = getBasicAttackConfig(combatant)
  const target = selectCombatTarget(
    combatant,
    combatants,
    attack.targetPriority,
    attack.targetLockStrategy,
  )

  return target?.instanceId === combatant.targetId
    ? combatant
    : {
        ...combatant,
        targetId: target?.instanceId ?? null,
      }
}

export function advanceCombatantTowardTarget(
  combatant: CombatantState,
  combatants: readonly CombatantState[],
  combatantsById: ReadonlyMap<string, CombatantState>,
  battleConfig: BattleConfig,
): CombatantState {
  if (
    !combatant.isAlive
    || combatant.targetId === null
    || combatant.currentAction !== null
    || hasControlStatus(combatant.statuses)
  ) {
    return combatant
  }

  let target = combatantsById.get(combatant.targetId)

  if (!target?.isAlive) {
    return combatant
  }

  const attack = getBasicAttackConfig(combatant)
  let requiredRange = getBasicAttackRange(attack, battleConfig)

  if (combatant.activeSkillProgress >= 1) {
    const activeSkill = getActiveSkillConfig(combatant)
    const activeSkillTarget = selectActiveSkillTarget(
      combatant,
      combatants,
      activeSkill,
      battleConfig,
    )

    if (activeSkillTarget) {
      target = activeSkillTarget

      if (
        isTargetInActiveSkillRange(
          combatant,
          target,
          activeSkill,
          battleConfig,
        )
      ) {
        return combatant
      }

      requiredRange = (
        battleConfig.battlefieldMaximumX
        - battleConfig.battlefieldMinimumX
      ) * activeSkill.targeting.castRangeRatio
    }
  }

  if (
    getDistanceBetweenCombatantEdges(combatant, target)
    <= requiredRange
  ) {
    return combatant
  }

  const distanceOutsideRange =
    getDistanceBetweenCombatantEdges(combatant, target)
    - requiredRange
  const direction = Math.sign(
    target.positionX - combatant.positionX,
  )
  const movementDistance = Math.min(
    distanceOutsideRange,
    combatant.stats.movementSpeed
      * getStatusAttributeMultiplier(
        combatant.statuses,
        'movement_speed',
      )
      * battleConfig.movementSpeedToWorldUnits
      * battleConfig.fixedStepSeconds,
  )

  return {
    ...combatant,
    facing: direction < 0 ? 'left' : 'right',
    positionX:
      combatant.positionX + direction * movementDistance,
  }
}

export function advanceAutonomousMovement(
  combatants: readonly CombatantState[],
  battleConfig: BattleConfig,
): {
  readonly combatants: readonly CombatantState[]
  readonly movements: readonly CombatantMovement[]
} {
  const combatantsById = new Map(
    combatants.map((combatant) => [
      combatant.instanceId,
      combatant,
    ]),
  )
  const movements: CombatantMovement[] = []
  const movedCombatants = combatants.map((combatant) => {
    const moved = advanceCombatantTowardTarget(
      combatant,
      combatants,
      combatantsById,
      battleConfig,
    )

    const movement = createCombatantMovement(
      combatant.instanceId,
      'autonomous',
      combatant.positionX,
      moved.positionX,
    )

    if (movement) {
      movements.push(movement)
    }

    return moved
  })

  return {
    combatants: movedCombatants,
    movements,
  }
}
