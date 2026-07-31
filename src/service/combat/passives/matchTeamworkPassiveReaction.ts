import type {
  CombatantState,
} from '../battle/combatTypes.ts'
import type {
  PassiveEffectEvent,
} from './passiveEffectEvents.ts'
import type {
  PassiveReactionCandidate,
} from './passiveReactionMatching.ts'
import type {
  PassiveRuntimeState,
} from './passiveRuntimeState.ts'

interface TeamworkReactionDecision {
  readonly handled: boolean
  readonly combatants: readonly CombatantState[]
  readonly shouldExecute: boolean
}

function updateRuntimeState(
  combatants: readonly CombatantState[],
  holderId: string,
  update: (
    runtimeState: PassiveRuntimeState,
  ) => PassiveRuntimeState,
): readonly CombatantState[] {
  return combatants.map((combatant) =>
    combatant.instanceId === holderId
      ? {
          ...combatant,
          passiveRuntimeState: update(
            combatant.passiveRuntimeState,
          ),
        }
      : combatant
  )
}

function reject(
  combatants: readonly CombatantState[],
): TeamworkReactionDecision {
  return {
    handled: true,
    combatants,
    shouldExecute: false,
  }
}

export function matchTeamworkPassiveReaction(
  candidate: PassiveReactionCandidate,
  event: PassiveEffectEvent,
  combatants: readonly CombatantState[],
): TeamworkReactionDecision {
  const trigger = candidate.reaction.trigger

  if (
    trigger.type !== 'other_ally_forced_displacement'
    && trigger.type !== 'healing_threshold_crossed'
  ) {
    return {
      handled: false,
      combatants,
      shouldExecute: false,
    }
  }

  const holder = combatants.find(
    ({ instanceId }) => instanceId === candidate.holderId,
  )
  const key =
    `${candidate.passiveAbilityId}:${candidate.reaction.effectId}`

  if (!holder?.isAlive) {
    return reject(combatants)
  }

  if (trigger.type === 'other_ally_forced_displacement') {
    const cooldownKey =
      `${candidate.passiveAbilityId}:forced_displacement`
    const eventSource = event.type
      === 'forced_displacement_completed'
      ? combatants.find(
          ({ instanceId }) => instanceId === event.sourceId,
        )
      : null
    const movedEnemy = event.type
      === 'forced_displacement_completed'
      && event.movedTargetIds.some((targetId) =>
        combatants.some(
          (combatant) =>
            combatant.instanceId === targetId
            && combatant.teamId !== holder.teamId,
        )
      )
    const isCoolingDown = event.type
      === 'forced_displacement_completed'
      && event.simulationTimeSeconds
        < (
          holder.passiveRuntimeState
            .nextAvailableTimeByEffectId[cooldownKey]
          ?? Number.NEGATIVE_INFINITY
        )
    const isSameActionGroup = event.type
      === 'forced_displacement_completed'
      && holder.passiveRuntimeState
        .lastTriggeredGroupIdByEffectId[cooldownKey]
        === event.actionId

    if (
      event.type !== 'forced_displacement_completed'
      || event.sourceId === holder.instanceId
      || eventSource?.teamId !== holder.teamId
      || !movedEnemy
      || (
        holder.activeSkillProgress >= 1
        && !isSameActionGroup
      )
      || (isCoolingDown && !isSameActionGroup)
      || holder.passiveRuntimeState
        .lastTriggeredGroupIdByEffectId[key]
        === event.actionId
    ) {
      return reject(combatants)
    }

    return {
      handled: true,
      combatants: updateRuntimeState(
        combatants,
        holder.instanceId,
        (runtimeState) => ({
          ...runtimeState,
          nextAvailableTimeByEffectId: {
            ...runtimeState.nextAvailableTimeByEffectId,
            [cooldownKey]:
              event.simulationTimeSeconds
              + trigger.internalCooldownSeconds,
          },
          lastTriggeredGroupIdByEffectId: {
            ...runtimeState.lastTriggeredGroupIdByEffectId,
            [key]: event.actionId,
            [cooldownKey]: event.actionId,
          },
        }),
      ),
      shouldExecute: true,
    }
  }

  const source = event.type === 'healing_completed'
    ? combatants.find(
        ({ instanceId }) => instanceId === event.sourceId,
      )
    : null
  const isCoolingDown = event.type === 'healing_completed'
    && event.simulationTimeSeconds
      < (
        holder.passiveRuntimeState
          .nextAvailableTimeByEffectId[key]
        ?? Number.NEGATIVE_INFINITY
      )

  if (
    event.type !== 'healing_completed'
    || event.targetId !== holder.instanceId
    || event.sourceId === holder.instanceId
    || source?.teamId !== holder.teamId
    || event.actualHealing <= 0
    || event.targetHealthBeforeHealing / holder.stats.health
      >= trigger.healthRatio
    || event.targetHealthAfterHealing / holder.stats.health
      < trigger.healthRatio
    || isCoolingDown
  ) {
    return reject(combatants)
  }

  return {
    handled: true,
    combatants: updateRuntimeState(
      combatants,
      holder.instanceId,
      (runtimeState) => ({
        ...runtimeState,
        nextAvailableTimeByEffectId: {
          ...runtimeState.nextAvailableTimeByEffectId,
          [key]:
            event.simulationTimeSeconds
            + trigger.internalCooldownSeconds,
        },
      }),
    ),
    shouldExecute: true,
  }
}
