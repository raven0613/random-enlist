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
  advanceProjectiles,
} from './advanceProjectiles.ts'
import { advanceAreaEffects } from './advanceAreaEffects.ts'
import {
  hasControlStatus,
} from '../statuses/statusQueries.ts'
import { advanceBattleStatuses } from '../statuses/advanceBattleStatuses.ts'
import {
  executeStatusLifecycleTriggers,
} from '../statuses/executeStatusLifecycleTriggers.ts'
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
  separateTeamCombatants,
} from './separateTeamCombatants.ts'
import {
  advanceAutonomousMovement,
  assignBasicAttackTarget,
} from './advanceCombatantMovement.ts'
import {
  executeMovementPassives,
} from '../passives/executeMovementPassives.ts'
import {
  hasPendingDefenseWaves,
  startDueDefenseWaves,
  updateDefenseWaveGap,
} from './advanceDefenseWaves.ts'
import {
  advanceDefenseCombat,
  clampCombatantsToOutpost,
} from './defense/advanceDefenseCombat.ts'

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
  scenario: BattleState['scenario'],
): BattleOutcome {
  if (
    scenario.type === 'defense'
    && scenario.outpost.currentDurability <= 0
  ) {
    return 'player_defeat'
  }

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
    combatant.statuses.length === 0
      ? combatant
      : {
          ...combatant,
          statuses: [],
        }
  )
}

export function advanceBattleStep(
  inputState: BattleState,
  battleConfig: BattleConfig,
): {
  readonly state: BattleState
  readonly events: readonly BattleEvent[]
} {
  if (inputState.phase === 'finished') {
    return {
      state: inputState,
      events: [],
    }
  }

  const waveResult = startDueDefenseWaves(
    inputState,
    battleConfig,
  )
  const state: BattleState = {
    ...inputState,
    scenario: waveResult.scenario,
    combatants: waveResult.combatants,
  }
  const events: BattleEvent[] = [...waveResult.events]
  const advancedStatuses = advanceBattleStatuses({
    battleConfig,
    battleId: state.encounterId,
    combatants: state.combatants,
    effectExecutionBudget:
      battleConfig.maximumSkillEffectExecutionsPerStep,
    elapsedSeconds: battleConfig.fixedStepSeconds,
    nextEffectSequence: state.nextEffectSequence,
    simulationTimeSeconds:
      state.simulationTimeSeconds,
  })
  const previousCombatantsById = new Map(
    state.combatants.map((combatant) => [
      combatant.instanceId,
      combatant,
    ]),
  )
  const statusTriggerResult = executeStatusLifecycleTriggers({
    battleConfig,
    battleId: state.encounterId,
    combatants: advancedStatuses.combatants,
    effectExecutionBudget:
      advancedStatuses.remainingEffectExecutions,
    nextEffectSequence:
      advancedStatuses.nextEffectSequence,
    triggers: advancedStatuses.triggers,
  })
  const areaResult = advanceAreaEffects({
    areas: state.areas,
    battleConfig,
    battleId: state.encounterId,
    combatants: statusTriggerResult.combatants,
    effectExecutionBudget:
      statusTriggerResult.remainingEffectExecutions,
    elapsedSeconds: battleConfig.fixedStepSeconds,
    nextEffectSequence:
      statusTriggerResult.nextEffectSequence,
  })
  const timedCombatants = areaResult.combatants.map(
    (combatant) =>
      state.phase === 'settling'
        ? advanceSettlementCombatantEffects(
            combatant,
          )
        : advanceCombatantTimers(
            combatant,
            battleConfig,
            hasControlStatus(
              previousCombatantsById.get(
                combatant.instanceId,
              )?.statuses ?? [],
            )
            && !hasControlStatus(combatant.statuses),
          ),
  )
  const projectileResult = advanceProjectiles(
    timedCombatants,
    state.projectiles,
    battleConfig.fixedStepSeconds,
    areaResult.nextEffectSequence,
    battleConfig,
    state.encounterId,
    state.simulationTimeSeconds,
    areaResult.remainingEffectExecutions,
  )
  const canResolveActions =
    state.phase === 'fighting'
    && hasLivingTeam(projectileResult.combatants, 'player')
  const skillResult = canResolveActions
    ? resolveCompletedActiveSkills(
        projectileResult.combatants,
        projectileResult.projectiles,
        projectileResult.nextEffectSequence,
        battleConfig,
        state.encounterId,
        state.simulationTimeSeconds,
        projectileResult.remainingSkillEffectExecutions,
      )
    : {
        combatants: projectileResult.combatants,
        projectiles: projectileResult.projectiles,
        events: [],
        nextEffectSequence:
          projectileResult.nextEffectSequence,
        remainingSkillEffectExecutions:
          projectileResult.remainingSkillEffectExecutions,
      }

  events.push(
    ...advancedStatuses.events,
    ...statusTriggerResult.events,
    ...areaResult.events,
    ...projectileResult.events,
    ...skillResult.events,
  )

  let combatants = cancelDefeatedActions(
    skillResult.combatants,
  )
  let projectiles = skillResult.projectiles
  let areas = [
    ...areaResult.areas,
    ...projectileResult.spawnedAreas,
  ]
  let nextEffectSequence = skillResult.nextEffectSequence
  let scenario = state.scenario
  let phase: BattleState['phase'] = state.phase
  let settlementElapsedSeconds =
    state.phase === 'settling'
      ? state.settlementElapsedSeconds
        + battleConfig.fixedStepSeconds
      : 0
  const playerIsDefeated =
    !hasLivingTeam(combatants, 'player')
  const outpostIsDestroyed =
    scenario.type === 'defense'
    && scenario.outpost.currentDurability <= 0
  const enemySideIsCleared =
    !hasLivingTeam(combatants, 'enemy')
    && !hasPendingDefenseWaves(state.scenario)

  if (
    phase === 'settling'
    || playerIsDefeated
    || outpostIsDestroyed
    || enemySideIsCleared
  ) {
    phase = 'settling'
    combatants = cancelUnresolvedActions(combatants)
  } else {
    const defensePositioning = scenario.type === 'defense'
      ? advanceDefenseCombat(
          combatants,
          scenario,
          battleConfig,
        )
      : null
    const targetedCombatants = defensePositioning === null
      ? combatants.map((combatant) =>
          assignBasicAttackTarget(combatant, combatants)
        )
      : defensePositioning.combatants
    const movement = defensePositioning ?? advanceAutonomousMovement(
      targetedCombatants,
      battleConfig,
    )
    if (defensePositioning !== null) {
      scenario = defensePositioning.scenario
      events.push(...defensePositioning.events)
    }
    const autonomouslyMovedIds = new Set(
      movement.movements.map(({ combatantId }) => combatantId),
    )
    const separatedPlayers = defensePositioning === null
      ? separateTeamCombatants(
          movement.combatants,
          'player',
          battleConfig,
          autonomouslyMovedIds,
        )
      : movement.combatants
    const separatedCombatants = defensePositioning === null
      ? separateTeamCombatants(
          separatedPlayers,
          'enemy',
          battleConfig,
          autonomouslyMovedIds,
        )
      : separatedPlayers
    const actionTargetedCombatants = defensePositioning === null
      ? separatedCombatants.map((combatant) =>
          assignBasicAttackTarget(
            combatant,
            separatedCombatants,
          )
        )
      : separatedCombatants
    const movementPassives =
      executeMovementPassives({
        battleConfig,
        battleId: state.encounterId,
        combatants: actionTargetedCombatants,
        movements: movement.movements,
        effectExecutionBudget:
          skillResult.remainingSkillEffectExecutions,
        nextEffectSequence,
        simulationTimeSeconds:
          state.simulationTimeSeconds,
      })
    nextEffectSequence =
      movementPassives.nextEffectSequence
    const defenseWasLost =
      scenario.type === 'defense'
      && scenario.outpost.currentDurability <= 0
    const skillStartResult = defenseWasLost
      ? {
          combatants: movementPassives.combatants,
          events: [],
        }
      : tryStartActiveSkills(
          movementPassives.combatants,
          battleConfig,
        )
    const basicAttackResult = defenseWasLost
      ? {
          combatants: skillStartResult.combatants,
          projectiles,
          events: [],
          nextEffectSequence,
        }
      : resolveBasicAttacks(
          skillStartResult.combatants,
          projectiles,
          nextEffectSequence,
          battleConfig,
          state.encounterId,
          state.simulationTimeSeconds,
          skillResult.remainingSkillEffectExecutions
            - movementPassives.effectExecutions,
        )

    combatants = cancelDefeatedActions(
      scenario.type === 'defense'
        ? clampCombatantsToOutpost(
            basicAttackResult.combatants,
            scenario.outpost,
          )
        : basicAttackResult.combatants,
    )
    projectiles = basicAttackResult.projectiles
    nextEffectSequence =
      basicAttackResult.nextEffectSequence
    events.push(
      ...movementPassives.events,
      ...skillStartResult.events,
      ...basicAttackResult.events,
    )

    if (
      !hasLivingTeam(combatants, 'player')
      || (
        scenario.type === 'defense'
        && scenario.outpost.currentDurability <= 0
      )
      || (
        !hasLivingTeam(combatants, 'enemy')
        && !hasPendingDefenseWaves(state.scenario)
      )
    ) {
      phase = 'settling'
      settlementElapsedSeconds = 0
      combatants = cancelUnresolvedActions(combatants)
    }
  }

  addDefeatEvents(state.combatants, combatants, events)

  const pendingIndependentEffects =
    projectiles.length > 0
    || areas.length > 0
    || combatants.some(
      (combatant) =>
        combatant.statuses.length > 0,
    )
  const settlementHasEnded =
    phase === 'settling'
    && (
      !pendingIndependentEffects
      || settlementElapsedSeconds
        >= battleConfig.settlementMaximumSeconds
    )
  const outcome = settlementHasEnded
    ? getOutcome(combatants, scenario)
    : null

  if (settlementHasEnded) {
    phase = 'finished'
    combatants = clearIndependentCombatantEffects(combatants)
    projectiles = []
    areas = []
    events.push({
      type: 'battle_finished',
      outcome: outcome ?? 'player_defeat',
    })
  }

  const simulationTimeSeconds =
    state.simulationTimeSeconds
    + battleConfig.fixedStepSeconds
  scenario = updateDefenseWaveGap(
    scenario,
    combatants,
    simulationTimeSeconds,
  )

  return {
    state: {
      ...state,
      scenario,
      phase,
      outcome,
      simulationTimeSeconds,
      settlementElapsedSeconds,
      nextEffectSequence,
      combatants,
      projectiles,
      areas,
    },
    events,
  }
}
