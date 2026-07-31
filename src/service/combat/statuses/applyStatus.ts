import type {
  StatusInstance,
  ApplyStatusInput,
  ApplyStatusResult,
} from './statusTypes.ts'

function isInStackingScope(
  existing: StatusInstance,
  incoming: StatusInstance,
): boolean {
  if (existing.stackingGroup !== incoming.stackingGroup) {
    return false
  }

  switch (incoming.stackingScope) {
    case 'global':
      return true
    case 'per_source':
    case 'per_source_target':
      return existing.sourceId === incoming.sourceId
  }
}

function createStatus(input: ApplyStatusInput): StatusInstance {
  const { definition } = input

  return {
    id: input.instanceId,
    statusId: definition.statusId,
    sourceId: input.sourceId,
    targetId: input.target.instanceId,
    tags: [...definition.tags],
    remainingSeconds: definition.durationSeconds,
    maximumRemainingSeconds: definition.durationSeconds,
    stacks: definition.payload.type === 'cooperative_mark'
      ? definition.maximumStacks
      : 1,
    maximumStacks: definition.maximumStacks,
    stackingGroup: definition.stackingGroup,
    stackingScope: definition.stackingScope,
    stackingPolicy: definition.stackingPolicy,
    sourceDeathPolicy: definition.sourceDeathPolicy,
    transferCount: 0,
    targetDefeatHandled: false,
    naturalExpiration: definition.naturalExpiration,
    removedByControl: definition.removedByControl,
    snapshot: {
      damageSource:
        input.damageSource
        ?? {
          type: 'system',
          sourceId: definition.statusId,
        },
      sourceAttackAttribute:
        input.sourceAttackAttribute
        ?? input.sourceAttackPower,
      sourceAttackPower: input.sourceAttackPower,
      sourceDefensePower:
        input.sourceDefensePower ?? input.sourceAttackPower,
      sourceHealingPower:
        input.sourceHealingPower ?? input.sourceAttackPower,
      skillContext: input.skillContext ?? null,
    },
    payload: {
      ...definition.payload,
    },
    nextPeriodicTickSeconds:
      definition.payload.type === 'periodic_damage'
      || definition.payload.type === 'periodic_heal'
        ? definition.payload.intervalSeconds
        : null,
    remainingShield:
      definition.payload.type === 'shield'
        ? definition.payload.absoluteAmount ?? (
            definition.payload.scalingAttribute === 'defense'
              ? input.sourceDefensePower
                ?? input.sourceAttackPower
              : input.sourceAttackAttribute
                ?? input.sourceAttackPower
          ) * definition.payload.amountMultiplier
        : null,
    consumedByIds:
      definition.payload.type === 'cooperative_mark'
        ? []
        : undefined,
  }
}

export function applyStatus(
  input: ApplyStatusInput,
): ApplyStatusResult {
  const incoming = createStatus(input)
  const incomingControl =
    incoming.payload.type === 'control'
      ? incoming.payload.controlType
      : null
  const baseStatuses = incomingControl === null
    ? input.target.statuses
    : input.target.statuses.filter(
        (status) =>
          !status.removedByControl?.includes(incomingControl),
      )
  const matchingIndex = baseStatuses.findIndex(
    (existing) =>
      isInStackingScope(existing, incoming)
      && (
        (
          incoming.stackingPolicy !== 'refresh_by_source'
          && incoming.stackingPolicy !== 'stack_by_source'
          && incoming.stackingPolicy
            !== 'independent_stack_refresh_by_source'
        )
        || existing.sourceId === incoming.sourceId
      ),
  )
  const matchingStatus = baseStatuses[matchingIndex]
  let statuses: readonly StatusInstance[]
  let appliedStatus = incoming
  let reachedMaximumStacks = incoming.maximumStacks === 1

  switch (incoming.stackingPolicy) {
    case 'independent':
    case 'highest':
      statuses = [...baseStatuses, incoming]
      break
    case 'refresh_by_source': {
      if (!matchingStatus) {
        statuses = [...baseStatuses, incoming]
        break
      }

      appliedStatus = {
        ...matchingStatus,
        remainingSeconds: incoming.remainingSeconds,
        snapshot: incoming.snapshot,
        payload: incoming.payload,
        nextPeriodicTickSeconds:
          incoming.nextPeriodicTickSeconds,
        remainingShield: incoming.remainingShield,
      }
      statuses = baseStatuses.map((status, index) =>
        index === matchingIndex ? appliedStatus : status
      )
      reachedMaximumStacks = false
      break
    }
    case 'stack_by_source': {
      if (!matchingStatus) {
        statuses = [...baseStatuses, incoming]
        break
      }

      const stacks = Math.min(
        incoming.maximumStacks,
        matchingStatus.stacks + 1,
      )

      reachedMaximumStacks =
        matchingStatus.stacks < incoming.maximumStacks
        && stacks === incoming.maximumStacks
      appliedStatus = {
        ...matchingStatus,
        remainingSeconds: incoming.remainingSeconds,
        stacks,
        snapshot: incoming.snapshot,
        payload: incoming.payload,
        nextPeriodicTickSeconds:
          incoming.nextPeriodicTickSeconds,
        maximumStacks: incoming.maximumStacks,
        remainingShield: incoming.remainingShield,
      }
      statuses = baseStatuses.map((status, index) =>
        index === matchingIndex ? appliedStatus : status
      )
      break
    }
    case 'independent_stack_refresh_by_source': {
      const matchingStatuses = baseStatuses.filter(
        (status) =>
          isInStackingScope(status, incoming)
          && status.sourceId === incoming.sourceId,
      )
      const matchingIds = new Set(
        matchingStatuses.map(({ id }) => id),
      )
      const canAdd =
        matchingStatuses.length < incoming.maximumStacks

      statuses = baseStatuses.map((status) =>
        matchingIds.has(status.id)
          ? {
              ...status,
              remainingSeconds: incoming.remainingSeconds,
              maximumStacks: incoming.maximumStacks,
            }
          : status
      )
      if (canAdd) {
        statuses = [...statuses, incoming]
      } else {
        appliedStatus = matchingStatuses.at(-1) ?? incoming
      }
      reachedMaximumStacks =
        canAdd
        && matchingStatuses.length + 1
          === incoming.maximumStacks
      break
    }
    case 'replace':
      statuses = [
        ...baseStatuses.filter(
          (status) => !isInStackingScope(status, incoming),
        ),
        incoming,
      ]
      break
  }

  const controlType =
    appliedStatus.payload.type === 'control'
      ? appliedStatus.payload.controlType
      : null
  const shouldResetSkill =
    controlType !== null
    && input.target.resolvedActiveSkill
      .controlAccumulation[controlType] === 'reset_and_pause'

  return {
    combatant: {
      ...input.target,
      activeSkillProgress: shouldResetSkill
        ? 0
        : input.target.activeSkillProgress,
      statuses,
    },
    status: appliedStatus,
    reachedMaximumStacks,
  }
}
