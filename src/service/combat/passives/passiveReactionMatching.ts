import type {
  PassiveAbilityReactionDefinition,
} from '../../../configs/combat/passiveAbilities.ts'
import type {
  CombatantState,
} from '../battle/combatTypes.ts'
import type {
  PassiveEffectEvent,
} from './passiveEffectEvents.ts'
import type {
  PassiveRuntimeState,
} from './passiveRuntimeState.ts'
import {
  matchTeamworkPassiveReaction,
} from './matchTeamworkPassiveReaction.ts'

export interface PassiveReactionCandidate {
  readonly holderId: string
  readonly passiveAbilityId: string
  readonly reaction: PassiveAbilityReactionDefinition
  readonly definitionIndex: number
}

export function getPassiveEffectKey(
  candidate: PassiveReactionCandidate,
): string {
  return `${candidate.passiveAbilityId}:${candidate.reaction.effectId}`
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

function addUnique(
  values: readonly string[],
  value: string,
): readonly string[] {
  return values.includes(value)
    ? values
    : [...values, value]
}

function removeValue(
  values: readonly string[],
  value: string,
): readonly string[] {
  return values.includes(value)
    ? values.filter((current) => current !== value)
    : values
}

export function getPassiveReactionCandidates(
  combatants: readonly CombatantState[],
): readonly PassiveReactionCandidate[] {
  return [...combatants]
    .sort((first, second) =>
      first.instanceId.localeCompare(second.instanceId)
    )
    .flatMap((combatant) =>
      combatant.passiveCombatProfile.reactions.map(
        ({ passiveAbilityId, effect }, definitionIndex) => ({
          holderId: combatant.instanceId,
          passiveAbilityId,
          reaction: effect,
          definitionIndex,
        }),
      )
    )
    .sort(
      (first, second) =>
        first.holderId.localeCompare(second.holderId)
        || first.definitionIndex - second.definitionIndex
        || first.reaction.effectId.localeCompare(
          second.reaction.effectId,
        ),
    )
}

export function shouldExecutePassiveReaction(
  candidate: PassiveReactionCandidate,
  event: PassiveEffectEvent,
  combatants: readonly CombatantState[],
): {
  readonly combatants: readonly CombatantState[]
  readonly shouldExecute: boolean
  readonly actionTargetId?: string
} {
  const holder = combatants.find(
    ({ instanceId }) =>
      instanceId === candidate.holderId,
  )

  if (!holder?.isAlive) {
    return {
      combatants,
      shouldExecute: false,
    }
  }

  const key = getPassiveEffectKey(candidate)
  const trigger = candidate.reaction.trigger
  const teamworkDecision = matchTeamworkPassiveReaction(
    candidate,
    event,
    combatants,
  )

  if (teamworkDecision.handled) {
    return teamworkDecision
  }

  if (
    trigger.type === 'next_basic_attack_after_active_skill'
  ) {
    if (
      event.type === 'active_skill_completed'
      && event.sourceId === candidate.holderId
    ) {
      return {
        combatants: updateRuntimeState(
          combatants,
          candidate.holderId,
          (runtimeState) => ({
            ...runtimeState,
            armedEffectIds: addUnique(
              runtimeState.armedEffectIds,
              key,
            ),
          }),
        ),
        shouldExecute: false,
      }
    }

    if (
      event.type !== 'damage_completed'
      || event.damageResult.kind !== 'basic_attack'
      || event.damageResult.sourceId !== candidate.holderId
      || !holder.passiveRuntimeState.armedEffectIds
        .includes(key)
    ) {
      return {
        combatants,
        shouldExecute: false,
      }
    }

    return {
      combatants: updateRuntimeState(
        combatants,
        candidate.holderId,
        (runtimeState) => ({
          ...runtimeState,
          armedEffectIds: removeValue(
            runtimeState.armedEffectIds,
            key,
          ),
        }),
      ),
      shouldExecute: true,
    }
  }

  if (trigger.type === 'every_nth_basic_attack') {
    if (
      event.type !== 'damage_completed'
      || event.damageResult.kind !== 'basic_attack'
      || event.damageResult.sourceId !== candidate.holderId
    ) {
      return {
        combatants,
        shouldExecute: false,
      }
    }

    const nextCount =
      (holder.passiveRuntimeState
        .countersByEffectId[key] ?? 0) + 1
    const shouldExecute = nextCount >= trigger.count

    return {
      combatants: updateRuntimeState(
        combatants,
        candidate.holderId,
        (runtimeState) => ({
          ...runtimeState,
          countersByEffectId: {
            ...runtimeState.countersByEffectId,
            [key]: shouldExecute ? 0 : nextCount,
          },
        }),
      ),
      shouldExecute,
    }
  }

  if (
    trigger.type === 'self_health_below_after_damage'
  ) {
    if (
      event.type !== 'damage_completed'
      || event.damageResult.targetId !== candidate.holderId
      || event.damageResult.actualHealthDamage <= 0
      || holder.passiveRuntimeState.consumedEffectIds
        .includes(key)
    ) {
      return {
        combatants,
        shouldExecute: false,
      }
    }

    const maximumHealth = holder.stats.health
    const crossedThreshold =
      event.targetHealthBeforeDamage / maximumHealth
        >= trigger.healthRatio
      && holder.currentHealth / maximumHealth
        < trigger.healthRatio

    if (!crossedThreshold) {
      return {
        combatants,
        shouldExecute: false,
      }
    }

    return {
      combatants: updateRuntimeState(
        combatants,
        candidate.holderId,
        (runtimeState) => ({
          ...runtimeState,
          consumedEffectIds: addUnique(
            runtimeState.consumedEffectIds,
            key,
          ),
        }),
      ),
      shouldExecute: true,
    }
  }

  if (trigger.type === 'basic_attack_damage_received') {
    return {
      combatants,
      shouldExecute:
        event.type === 'damage_completed'
        && event.damageResult.kind === 'basic_attack'
        && event.damageResult.targetId === candidate.holderId
        && (
          event.damageResult.actualHealthDamage > 0
          || event.damageResult.shieldAbsorbed > 0
        ),
    }
  }

  if (
    trigger.type
    === 'movement_distance_reached'
  ) {
    if (
      event.type === 'damage_completed'
      && event.damageResult.targetId === candidate.holderId
      && (
        event.damageResult.actualHealthDamage > 0
        || event.damageResult.shieldAbsorbed > 0
      )
      && holder.passiveRuntimeState.armedEffectIds.includes(key)
    ) {
      return {
        combatants: updateRuntimeState(
          combatants,
          candidate.holderId,
          (runtimeState) => ({
            ...runtimeState,
            countersByEffectId: {
              ...runtimeState.countersByEffectId,
              [key]: 0,
            },
            armedEffectIds: removeValue(
              runtimeState.armedEffectIds,
              key,
            ),
          }),
        ),
        shouldExecute: false,
      }
    }

    if (
      event.type !== 'combatant_moved'
      || event.sourceId !== candidate.holderId
    ) {
      return {
        combatants,
        shouldExecute: false,
      }
    }

    if (holder.passiveRuntimeState.armedEffectIds.includes(key)) {
      return {
        combatants,
        shouldExecute: false,
      }
    }

    const distance =
      (holder.passiveRuntimeState
        .countersByEffectId[key] ?? 0) + event.distance
    const shouldExecute = distance >= trigger.distance

    return {
      combatants: updateRuntimeState(
        combatants,
        candidate.holderId,
        (runtimeState) => ({
          ...runtimeState,
          countersByEffectId: {
            ...runtimeState.countersByEffectId,
            [key]: distance,
          },
          armedEffectIds: shouldExecute
            ? addUnique(runtimeState.armedEffectIds, key)
            : runtimeState.armedEffectIds,
        }),
      ),
      shouldExecute,
    }
  }

  if (trigger.type === 'target_defeated') {
    if (
      event.type !== 'damage_group_completed'
      || event.sourceId !== candidate.holderId
      || !event.damageRecords.some(
        ({ damageResult }) => damageResult.defeated,
      )
      || holder.passiveRuntimeState
        .lastTriggeredGroupIdByEffectId[key]
        === event.groupId
    ) {
      return {
        combatants,
        shouldExecute: false,
      }
    }

    return {
      combatants: updateRuntimeState(
        combatants,
        candidate.holderId,
        (runtimeState) => ({
          ...runtimeState,
          lastTriggeredGroupIdByEffectId: {
            ...runtimeState.lastTriggeredGroupIdByEffectId,
            [key]: event.groupId,
          },
        }),
      ),
      shouldExecute: true,
    }
  }

  if (
    trigger.type === 'other_ally_health_below_after_damage'
  ) {
    if (
      event.type !== 'damage_group_completed'
      || holder.passiveRuntimeState.consumedEffectIds
        .includes(key)
    ) {
      return {
        combatants,
        shouldExecute: false,
      }
    }

    const eligibleTargets = event.damageRecords.flatMap(
      ({ damageResult, targetHealthBeforeDamage }) => {
        const target = combatants.find(
          ({ instanceId }) =>
            instanceId === damageResult.targetId,
        )

        if (
          !target?.isAlive
          || target.instanceId === candidate.holderId
          || target.teamId !== holder.teamId
          || damageResult.actualHealthDamage <= 0
          || targetHealthBeforeDamage / target.stats.health
            < trigger.healthRatio
          || target.currentHealth / target.stats.health
            >= trigger.healthRatio
        ) {
          return []
        }

        return [target]
      },
    ).sort(
      (first, second) =>
        first.currentHealth / first.stats.health
        - second.currentHealth / second.stats.health
        || first.instanceId.localeCompare(second.instanceId),
    )
    const selectedTarget = eligibleTargets[0]

    if (!selectedTarget) {
      return {
        combatants,
        shouldExecute: false,
      }
    }

    return {
      combatants: updateRuntimeState(
        combatants,
        candidate.holderId,
        (runtimeState) => ({
          ...runtimeState,
          consumedEffectIds: addUnique(
            runtimeState.consumedEffectIds,
            key,
          ),
        }),
      ),
      shouldExecute: true,
      actionTargetId: selectedTarget.instanceId,
    }
  }

  return {
    combatants,
    shouldExecute: false,
  }
}
