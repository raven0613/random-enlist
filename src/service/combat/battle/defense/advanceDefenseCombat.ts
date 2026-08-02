import type {
  BattleConfig,
} from '../../../../configs/combat/battleConfig.ts'
import {
  advanceCombatantTowardTarget,
  assignBasicAttackTarget,
} from '../advanceCombatantMovement.ts'
import {
  getActiveSkillConfig,
  getBasicAttackConfig,
} from '../combatConfigLookup.ts'
import {
  getBasicAttackRange,
  getDistanceBetweenCombatantEdges,
  isTargetInBasicAttackRange,
} from '../combatMath.ts'
import type {
  BattleEvent,
  BattleScenarioState,
  CombatantState,
  DefenseOutpostState,
} from '../combatTypes.ts'
import {
  createCombatantMovement,
} from '../combatMovement.ts'
import type {
  CombatantMovement,
} from '../combatMovement.ts'
import {
  isTargetInActiveSkillRange,
  selectActiveSkillTarget,
} from '../selectActiveSkillTarget.ts'
import {
  separateTeamCombatants,
} from '../separateTeamCombatants.ts'
import {
  getStatusAttributeMultiplier,
  hasControlStatus,
} from '../../statuses/statusQueries.ts'
import {
  getDefensePriorityTargetId,
  reconcileDefenseRelationships,
  resolveNaturalInterceptions,
} from './defenseRelationships.ts'

interface DefenseCombatResult {
  readonly combatants: readonly CombatantState[]
  readonly scenario: Extract<BattleScenarioState, { type: 'defense' }>
  readonly movements: readonly CombatantMovement[]
  readonly events: readonly BattleEvent[]
}

function isInOutpostRange(
  enemy: CombatantState,
  outpost: DefenseOutpostState,
  battleConfig: BattleConfig,
): boolean {
  return getDistanceBetweenCombatantEdges(enemy, outpost)
    <= getBasicAttackRange(
      getBasicAttackConfig(enemy),
      battleConfig,
    ) + Number.EPSILON
}

function canMaintainOutpostAttack(
  enemy: CombatantState,
  outpost: DefenseOutpostState,
  battleConfig: BattleConfig,
): boolean {
  return enemy.isAlive
    && !hasControlStatus(enemy.statuses)
    && getDefensePriorityTargetId(enemy) === null
    && isInOutpostRange(enemy, outpost, battleConfig)
}

function resolveOutpostAttacks(
  combatants: readonly CombatantState[],
  outpost: DefenseOutpostState,
  battleConfig: BattleConfig,
): {
  readonly combatants: readonly CombatantState[]
  readonly outpost: DefenseOutpostState
  readonly events: readonly BattleEvent[]
} {
  let currentDurability = outpost.currentDurability
  const events: BattleEvent[] = []
  const nextCombatants = combatants.map((combatant) => {
    if (combatant.currentAction?.type !== 'outpost_attack') {
      return combatant
    }

    if (!canMaintainOutpostAttack(combatant, outpost, battleConfig)) {
      events.push({
        type: 'outpost_attack_cancelled',
        attackerId: combatant.instanceId,
      })
      return { ...combatant, currentAction: null }
    }

    if (
      combatant.currentAction.remainingSeconds > Number.EPSILON
      || currentDurability <= 0
    ) {
      return combatant
    }

    const damage = Math.min(
      currentDurability,
      battleConfig.defenseOutpostDamagePerAttack,
    )
    currentDurability -= damage
    events.push({
      type: 'outpost_damaged',
      attackerId: combatant.instanceId,
      damage,
      remainingDurability: currentDurability,
    })
    events.push({
      type: 'outpost_attack_completed',
      attackerId: combatant.instanceId,
    })

    return {
      ...combatant,
      currentAction: currentDurability > 0
        ? {
            type: 'outpost_attack' as const,
            remainingSeconds: combatant.defenseProfile
              ?.outpostAttack.repeatIntervalSeconds ?? 0,
            totalSeconds: combatant.defenseProfile
              ?.outpostAttack.repeatIntervalSeconds ?? 0,
          }
        : null,
    }
  })

  return {
    combatants: nextCombatants,
    outpost: {
      ...outpost,
      currentDurability,
    },
    events,
  }
}

function hasActionableTargetInRange(
  enemy: CombatantState,
  combatants: readonly CombatantState[],
  battleConfig: BattleConfig,
): boolean {
  const basicTarget = enemy.targetId
    ? combatants.find(
        ({ instanceId }) => instanceId === enemy.targetId,
      )
    : undefined

  if (
    basicTarget?.isAlive
    && isTargetInBasicAttackRange(
      enemy,
      basicTarget,
      getBasicAttackConfig(enemy),
      battleConfig,
    )
  ) {
    return true
  }

  if (enemy.activeSkillProgress < 1) {
    return false
  }

  const skill = getActiveSkillConfig(enemy)
  const skillTarget = selectActiveSkillTarget(
    enemy,
    combatants,
    skill,
    battleConfig,
  )

  return skillTarget !== null
    && isTargetInActiveSkillRange(
      enemy,
      skillTarget,
      skill,
      battleConfig,
    )
}

function advanceEnemyTowardOutpost(
  enemy: CombatantState,
  outpost: DefenseOutpostState,
  battleConfig: BattleConfig,
): CombatantState {
  if (
    !enemy.isAlive
    || enemy.currentAction !== null
    || hasControlStatus(enemy.statuses)
  ) {
    return enemy
  }

  const outpostRightEdge = outpost.positionX + outpost.unitWidth / 2
  const stopPosition = outpostRightEdge
    + enemy.unitWidth / 2
    + getBasicAttackRange(
      getBasicAttackConfig(enemy),
      battleConfig,
    )

  if (enemy.positionX <= stopPosition + Number.EPSILON) {
    return enemy.positionX < stopPosition
      ? { ...enemy, positionX: stopPosition, facing: 'left' }
      : enemy
  }

  const movementDistance = Math.min(
    enemy.positionX - stopPosition,
    enemy.stats.movementSpeed
      * getStatusAttributeMultiplier(
        enemy.statuses,
        'movement_speed',
      )
      * battleConfig.movementSpeedToWorldUnits
      * battleConfig.fixedStepSeconds,
  )

  return {
    ...enemy,
    positionX: enemy.positionX - movementDistance,
    facing: 'left',
  }
}

function assignDefenseTarget(
  combatant: CombatantState,
  combatants: readonly CombatantState[],
): CombatantState {
  if (combatant.defenseProfile === null) {
    return assignBasicAttackTarget(combatant, combatants)
  }

  const priorityTargetId = getDefensePriorityTargetId(combatant)

  if (priorityTargetId !== null) {
    return combatant.targetId === priorityTargetId
      ? combatant
      : { ...combatant, targetId: priorityTargetId }
  }

  return assignBasicAttackTarget(combatant, combatants)
}

function moveDefenseCombatants(
  combatants: readonly CombatantState[],
  outpost: DefenseOutpostState,
  battleConfig: BattleConfig,
): {
  readonly combatants: readonly CombatantState[]
  readonly movedCombatantIds: ReadonlySet<string>
} {
  const combatantsById = new Map(
    combatants.map((combatant) => [combatant.instanceId, combatant]),
  )
  const movedCombatantIds = new Set<string>()
  const moved = combatants.map((combatant) => {
    let next: CombatantState

    if (combatant.defenseProfile === null) {
      next = advanceCombatantTowardTarget(
        combatant,
        combatants,
        combatantsById,
        battleConfig,
      )
    } else if (getDefensePriorityTargetId(combatant) !== null) {
      next = advanceCombatantTowardTarget(
        combatant,
        combatants,
        combatantsById,
        battleConfig,
      )
    } else if (
      combatant.defenseProfile.role !== 'advancer'
      && hasActionableTargetInRange(
        combatant,
        combatants,
        battleConfig,
      )
    ) {
      next = combatant
    } else {
      next = advanceEnemyTowardOutpost(
        combatant,
        outpost,
        battleConfig,
      )
    }

    if (
      Math.abs(next.positionX - combatant.positionX)
      > Number.EPSILON
    ) {
      movedCombatantIds.add(combatant.instanceId)
    }
    return next
  })

  return { combatants: moved, movedCombatantIds }
}

function startOutpostAttacks(
  combatants: readonly CombatantState[],
  outpost: DefenseOutpostState,
  battleConfig: BattleConfig,
): {
  readonly combatants: readonly CombatantState[]
  readonly events: readonly BattleEvent[]
} {
  const events: BattleEvent[] = []

  return {
    combatants: combatants.map((combatant) => {
      if (
        combatant.defenseProfile === null
        || combatant.currentAction !== null
        || !canMaintainOutpostAttack(
          combatant,
          outpost,
          battleConfig,
        )
      ) {
        return combatant
      }

      events.push({
        type: 'outpost_attack_started',
        attackerId: combatant.instanceId,
      })
      return {
        ...combatant,
        targetId: null,
        currentAction: {
          type: 'outpost_attack',
          remainingSeconds:
            combatant.defenseProfile.outpostAttack
              .initialWindupSeconds,
          totalSeconds:
            combatant.defenseProfile.outpostAttack
              .initialWindupSeconds,
        },
      }
    }),
    events,
  }
}

export function clampCombatantsToOutpost(
  combatants: readonly CombatantState[],
  outpost: DefenseOutpostState,
): readonly CombatantState[] {
  const outpostRightEdge = outpost.positionX + outpost.unitWidth / 2

  return combatants.map((combatant) => {
    const minimumPosition = outpostRightEdge + combatant.unitWidth / 2

    return combatant.positionX < minimumPosition
      ? { ...combatant, positionX: minimumPosition }
      : combatant
  })
}

export function advanceDefenseCombat(
  combatants: readonly CombatantState[],
  scenario: Extract<BattleScenarioState, { type: 'defense' }>,
  battleConfig: BattleConfig,
): DefenseCombatResult {
  const relationshipCombatants = reconcileDefenseRelationships(
    combatants,
    battleConfig,
  )
  const outpostResult = resolveOutpostAttacks(
    relationshipCombatants,
    scenario.outpost,
    battleConfig,
  )

  if (outpostResult.outpost.currentDurability <= 0) {
    return {
      combatants: outpostResult.combatants,
      scenario: { ...scenario, outpost: outpostResult.outpost },
      movements: [],
      events: outpostResult.events,
    }
  }

  const targeted = outpostResult.combatants.map((combatant) =>
    assignDefenseTarget(combatant, outpostResult.combatants)
  )
  const previousPositionById = new Map(
    targeted.map(({ instanceId, positionX }) => [instanceId, positionX]),
  )
  const movement = moveDefenseCombatants(
    targeted,
    outpostResult.outpost,
    battleConfig,
  )
  const movingIds = new Set(
    movement.movedCombatantIds,
  )
  const separatedPlayers = separateTeamCombatants(
    movement.combatants,
    'player',
    battleConfig,
    movingIds,
  )
  const separated = separateTeamCombatants(
    separatedPlayers,
    'enemy',
    battleConfig,
    movingIds,
  )
  const interception = resolveNaturalInterceptions(
    clampCombatantsToOutpost(separated, outpostResult.outpost),
    previousPositionById,
    battleConfig,
  )
  const retargeted = interception.combatants.map((combatant) =>
    assignDefenseTarget(combatant, interception.combatants)
  )
  const started = startOutpostAttacks(
    retargeted,
    outpostResult.outpost,
    battleConfig,
  )
  const finalPositionById = new Map(
    started.combatants.map(
      ({ instanceId, positionX }) => [instanceId, positionX],
    ),
  )
  const movements = targeted.flatMap((combatant) => {
    if (!movingIds.has(combatant.instanceId)) {
      return []
    }

    const movementRecord = createCombatantMovement(
      combatant.instanceId,
      'autonomous',
      combatant.positionX,
      finalPositionById.get(combatant.instanceId)
        ?? combatant.positionX,
    )

    return movementRecord ? [movementRecord] : []
  })

  return {
    combatants: started.combatants,
    scenario: { ...scenario, outpost: outpostResult.outpost },
    movements,
    events: [
      ...outpostResult.events,
      ...interception.events,
      ...started.events,
    ],
  }
}
