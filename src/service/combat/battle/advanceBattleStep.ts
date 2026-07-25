import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import {
  resolveCompletedActiveSkills,
  tryStartActiveSkills,
} from './advanceActiveSkills.ts'
import {
  advanceCombatantTimers,
  advanceSettlementCombatantEffects,
} from './advanceCombatantTimers.ts'
import {
  advanceCombatModifiers,
} from './combatModifiers.ts'
import {
  advanceProjectiles,
} from './advanceProjectiles.ts'
import {
  getActiveSkillConfig,
  getBasicAttackConfig,
} from './combatConfigLookup.ts'
import {
  getBasicAttackRange,
  getDistanceBetweenCombatantEdges,
} from './combatMath.ts'
import {
  hasControlEffect,
} from './controlEffects.ts'
import type {
  BattleEvent,
  BattleOutcome,
  BattleState,
  CombatantState,
} from './combatTypes.ts'
import {
  resolveBasicAttacks,
} from './resolveBasicAttacks.ts'
import {
  isTargetInActiveSkillRange,
  selectActiveSkillTarget,
} from './selectActiveSkillTarget.ts'
import {
  selectCombatTarget,
} from './selectCombatTarget.ts'
import {
  separateTeamCombatants,
} from './separateTeamCombatants.ts'

function assignBasicAttackTarget(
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

function advanceMovement(
  combatant: CombatantState,
  combatants: readonly CombatantState[],
  combatantsById: ReadonlyMap<string, CombatantState>,
  battleConfig: BattleConfig,
): CombatantState {
  if (
    !combatant.isAlive
    || combatant.targetId === null
    || combatant.currentAction !== null
    || hasControlEffect(combatant.controls)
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
      ) * activeSkill.castRangeRatio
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

function hasLivingTeam(
  combatants: readonly CombatantState[],
  teamId: CombatantState['teamId'],
): boolean {
  return combatants.some(
    (combatant) =>
      combatant.teamId === teamId && combatant.isAlive,
  )
}

function getOutcome(
  combatants: readonly CombatantState[],
): BattleOutcome {
  return hasLivingTeam(combatants, 'player')
    && !hasLivingTeam(combatants, 'enemy')
    ? 'player_victory'
    : 'player_defeat'
}

function addDefeatEvents(
  before: readonly CombatantState[],
  after: readonly CombatantState[],
  events: BattleEvent[],
): void {
  const wasAliveById = new Map(
    before.map((combatant) => [
      combatant.instanceId,
      combatant.isAlive,
    ]),
  )

  for (const combatant of after) {
    if (
      wasAliveById.get(combatant.instanceId)
      && !combatant.isAlive
    ) {
      events.push({
        type: 'combatant_defeated',
        combatantId: combatant.instanceId,
      })
    }
  }
}

function cancelUnresolvedActions(
  combatants: readonly CombatantState[],
): readonly CombatantState[] {
  return combatants.map((combatant) =>
    combatant.currentAction === null
      ? combatant
      : {
          ...combatant,
          currentAction: null,
        }
  )
}

function cancelDefeatedActions(
  combatants: readonly CombatantState[],
): readonly CombatantState[] {
  return combatants.map((combatant) =>
    !combatant.isAlive && combatant.currentAction !== null
      ? {
          ...combatant,
          currentAction: null,
        }
      : combatant
  )
}

function clearIndependentCombatantEffects(
  combatants: readonly CombatantState[],
): readonly CombatantState[] {
  return combatants.map((combatant) =>
    combatant.controls.length === 0
      ? combatant
      : {
          ...combatant,
          controls: [],
        }
  )
}

export function advanceBattleStep(
  state: BattleState,
  battleConfig: BattleConfig,
): {
  readonly state: BattleState
  readonly events: readonly BattleEvent[]
} {
  if (state.phase === 'finished') {
    return {
      state,
      events: [],
    }
  }

  const events: BattleEvent[] = []
  const timedCombatants = state.combatants.map(
    (combatant) =>
      state.phase === 'settling'
        ? advanceSettlementCombatantEffects(
            combatant,
            battleConfig,
          )
        : advanceCombatantTimers(combatant, battleConfig),
  )
  const timedModifiers = advanceCombatModifiers(
    state.modifiers,
    battleConfig.fixedStepSeconds,
  )
  const projectileResult = advanceProjectiles(
    timedCombatants,
    timedModifiers,
    state.projectiles,
    battleConfig.fixedStepSeconds,
    state.nextEffectSequence,
    battleConfig,
  )
  const canResolveActions =
    state.phase === 'fighting'
    && hasLivingTeam(projectileResult.combatants, 'player')
    && hasLivingTeam(projectileResult.combatants, 'enemy')
  const skillResult = canResolveActions
    ? resolveCompletedActiveSkills(
        projectileResult.combatants,
        projectileResult.modifiers,
        projectileResult.projectiles,
        projectileResult.nextEffectSequence,
        battleConfig,
      )
    : {
        combatants: projectileResult.combatants,
        modifiers: projectileResult.modifiers,
        projectiles: projectileResult.projectiles,
        events: [],
        nextEffectSequence:
          projectileResult.nextEffectSequence,
      }

  events.push(
    ...projectileResult.events,
    ...skillResult.events,
  )

  let combatants = cancelDefeatedActions(
    skillResult.combatants,
  )
  let projectiles = skillResult.projectiles
  let modifiers = skillResult.modifiers
  let nextEffectSequence = skillResult.nextEffectSequence
  let phase: BattleState['phase'] = state.phase
  let settlementElapsedSeconds =
    state.phase === 'settling'
      ? state.settlementElapsedSeconds
        + battleConfig.fixedStepSeconds
      : 0
  const aTeamIsDefeated =
    !hasLivingTeam(combatants, 'player')
    || !hasLivingTeam(combatants, 'enemy')

  if (phase === 'settling' || aTeamIsDefeated) {
    phase = 'settling'
    combatants = cancelUnresolvedActions(combatants)
  } else {
    const targetedCombatants = combatants.map(
      (combatant) =>
        assignBasicAttackTarget(combatant, combatants),
    )
    const targetedById = new Map(
      targetedCombatants.map((combatant) => [
        combatant.instanceId,
        combatant,
      ]),
    )
    const autonomouslyMovedIds = new Set<string>()
    const movedCombatants = targetedCombatants.map((combatant) => {
      const moved = advanceMovement(
        combatant,
        targetedCombatants,
        targetedById,
        battleConfig,
      )

      if (moved.positionX !== combatant.positionX) {
        autonomouslyMovedIds.add(combatant.instanceId)
      }

      return moved
    })
    const separatedPlayers = separateTeamCombatants(
      movedCombatants,
      'player',
      battleConfig,
      autonomouslyMovedIds,
    )
    const separatedCombatants = separateTeamCombatants(
      separatedPlayers,
      'enemy',
      battleConfig,
      autonomouslyMovedIds,
    )
    const actionTargetedCombatants = separatedCombatants.map(
      (combatant) =>
        assignBasicAttackTarget(
          combatant,
          separatedCombatants,
        ),
    )
    const skillStartResult = tryStartActiveSkills(
      actionTargetedCombatants,
      battleConfig,
    )
    const basicAttackResult = resolveBasicAttacks(
      skillStartResult.combatants,
      modifiers,
      projectiles,
      nextEffectSequence,
      battleConfig,
    )

    combatants = cancelDefeatedActions(
      basicAttackResult.combatants,
    )
    projectiles = basicAttackResult.projectiles
    nextEffectSequence =
      basicAttackResult.nextEffectSequence
    events.push(
      ...skillStartResult.events,
      ...basicAttackResult.events,
    )

    if (
      !hasLivingTeam(combatants, 'player')
      || !hasLivingTeam(combatants, 'enemy')
    ) {
      phase = 'settling'
      settlementElapsedSeconds = 0
      combatants = cancelUnresolvedActions(combatants)
    }
  }

  addDefeatEvents(state.combatants, combatants, events)

  const pendingIndependentEffects =
    projectiles.length > 0
    || modifiers.length > 0
    || combatants.some(
      (combatant) =>
        combatant.isAlive && combatant.controls.length > 0,
    )
  const settlementHasEnded =
    phase === 'settling'
    && (
      !pendingIndependentEffects
      || settlementElapsedSeconds
        >= battleConfig.settlementMaximumSeconds
    )
  const outcome = settlementHasEnded
    ? getOutcome(combatants)
    : null

  if (settlementHasEnded) {
    phase = 'finished'
    combatants = clearIndependentCombatantEffects(combatants)
    projectiles = []
    modifiers = []
    events.push({
      type: 'battle_finished',
      outcome: outcome ?? 'player_defeat',
    })
  }

  return {
    state: {
      ...state,
      phase,
      outcome,
      simulationTimeSeconds:
        state.simulationTimeSeconds + battleConfig.fixedStepSeconds,
      settlementElapsedSeconds,
      nextEffectSequence,
      combatants,
      projectiles,
      modifiers,
    },
    events,
  }
}
