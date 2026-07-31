import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import {
  applyDamageWithPassiveEffects,
} from '../passives/applyDamageWithPassiveEffects.ts'
import {
  executeDamageGroupPassives,
} from '../passives/executePassiveEffects.ts'
import type {
  PassiveDamageRecord,
} from '../passives/passiveEffectEvents.ts'
import {
  applyHealingWithPassiveEffects,
} from '../passives/applyHealingWithPassiveEffects.ts'
import type {
  BattleEvent,
  CombatantState,
} from '../battle/combatTypes.ts'
import type {
  StatusInstance,
  StatusLifecycleTrigger,
} from './statusTypes.ts'

export interface AdvanceBattleStatusesInput {
  readonly battleConfig: BattleConfig
  readonly battleId?: string
  readonly combatants: readonly CombatantState[]
  readonly effectExecutionBudget?: number
  readonly elapsedSeconds: number
  readonly nextEffectSequence?: number
  readonly simulationTimeSeconds?: number
}

export interface AdvanceBattleStatusesResult {
  readonly combatants: readonly CombatantState[]
  readonly events: readonly BattleEvent[]
  readonly nextEffectSequence: number
  readonly remainingEffectExecutions: number
  readonly triggers: readonly StatusLifecycleTrigger[]
}

interface AdvancedStatus {
  readonly status: StatusInstance | null
  readonly tickCount: number
}

interface PendingDamageGroup {
  readonly actionId: string
  readonly groupId: string
  readonly sourceId: string
  readonly damageRecords: PassiveDamageRecord[]
}

function createTargetDefeatTriggers(
  statuses: readonly StatusInstance[],
): readonly StatusLifecycleTrigger[] {
  const groups = new Map<string, StatusInstance[]>()

  for (const status of statuses) {
    if (status.targetDefeatHandled) {
      continue
    }

    const key = `${status.sourceId}\u0000${status.statusId}`
    const group = groups.get(key)

    if (group) {
      group.push(status)
    } else {
      groups.set(key, [status])
    }
  }

  return [...groups.values()].flatMap((relatedStatuses) => {
    const status = relatedStatuses[0]

    return status
      ? [{
          trigger: 'target_defeated' as const,
          status,
          relatedStatuses,
        }]
      : []
  })
}

function markTargetDefeatHandled(
  statuses: readonly StatusInstance[],
): readonly StatusInstance[] {
  return statuses.map((status) =>
    status.targetDefeatHandled
      ? status
      : {
          ...status,
          targetDefeatHandled: true,
        }
  )
}

function advanceStatus(
  status: StatusInstance,
  elapsedSeconds: number,
): AdvancedStatus {
  if (status.naturalExpiration === 'never') {
    return {
      status,
      tickCount: 0,
    }
  }

  const effectiveElapsed = Math.min(
    elapsedSeconds,
    status.remainingSeconds,
  )
  const remainingSeconds =
    status.remainingSeconds - elapsedSeconds

  if (
    (
      status.payload.type !== 'periodic_damage'
      && status.payload.type !== 'periodic_heal'
    )
    || status.nextPeriodicTickSeconds === null
  ) {
    return {
      status: remainingSeconds > Number.EPSILON
        ? {
            ...status,
            remainingSeconds,
          }
        : null,
      tickCount: 0,
    }
  }

  let tickCount = 0
  let nextTick = status.nextPeriodicTickSeconds

  while (nextTick <= effectiveElapsed + Number.EPSILON) {
    tickCount += 1
    nextTick += status.payload.intervalSeconds
  }

  return {
    status: remainingSeconds > Number.EPSILON
      ? {
          ...status,
          remainingSeconds,
          nextPeriodicTickSeconds: nextTick - effectiveElapsed,
        }
      : null,
    tickCount,
  }
}

export function advanceBattleStatuses({
  battleConfig,
  battleId = 'status-advance',
  combatants,
  effectExecutionBudget =
    battleConfig.maximumSkillEffectExecutionsPerStep,
  elapsedSeconds,
  nextEffectSequence: initialEffectSequence = 1,
  simulationTimeSeconds = 0,
}: AdvanceBattleStatusesInput): AdvanceBattleStatusesResult {
  let nextCombatants = combatants
  let nextEffectSequence = initialEffectSequence
  let remainingEffectExecutions = effectExecutionBudget
  const events: BattleEvent[] = []
  const triggers: StatusLifecycleTrigger[] = []
  const pendingDamageGroups = new Map<
    string,
    PendingDamageGroup
  >()
  const sourceAliveById = new Map(
    combatants.map(({ instanceId, isAlive }) => [
      instanceId,
      isAlive,
    ]),
  )

  for (const originalTarget of combatants) {
    const target = nextCombatants.find(
      ({ instanceId }) =>
        instanceId === originalTarget.instanceId,
    )

    if (!target) {
      continue
    }

    if (!target.isAlive) {
      triggers.push(
        ...createTargetDefeatTriggers(target.statuses),
      )
      nextCombatants = nextCombatants.map((combatant) =>
        combatant.instanceId === target.instanceId
          ? {
              ...combatant,
              statuses: markTargetDefeatHandled(
                combatant.statuses,
              ),
            }
          : combatant
      )
      continue
    }

    const retainedStatuses: StatusInstance[] = []

    for (const status of target.statuses) {
      if (
        status.sourceDeathPolicy === 'remove'
        && sourceAliveById.get(status.sourceId) !== true
      ) {
        events.push({
          type: 'status_expired',
          sourceId: status.sourceId,
          targetId: status.targetId,
          statusId: status.statusId,
        })
        triggers.push({
          trigger: 'status_expired',
          status,
        })
        continue
      }

      const advanced = advanceStatus(status, elapsedSeconds)

      for (
        let tickIndex = 0;
        tickIndex < advanced.tickCount;
        tickIndex += 1
      ) {
        if (status.payload.type === 'periodic_damage') {
          const targetHealthBeforeDamage =
            nextCombatants.find(
              ({ instanceId }) =>
                instanceId === status.targetId,
            )?.currentHealth ?? 0
          const actionId =
            status.snapshot.skillContext?.actionId
            ?? status.id
          const groupId =
            `${actionId}:periodic:`
            + `${status.remainingSeconds}:${tickIndex}`
          const damageResult =
            applyDamageWithPassiveEffects({
              battleConfig,
              battleId,
              combatants: nextCombatants,
              effectExecutionBudget:
                remainingEffectExecutions,
              nextEffectSequence,
              request: {
                actionId,
                sourceId: status.sourceId,
                targetId: status.targetId,
                kind: 'periodic',
                damageSource: status.snapshot.damageSource,
                rawDamage:
                  status.snapshot.sourceAttackPower
                  * status.payload.damageMultiplierPerTick
                  * status.stacks,
              },
            })

          nextCombatants = damageResult.combatants
          nextEffectSequence =
            damageResult.nextEffectSequence
          remainingEffectExecutions -=
            damageResult.effectExecutions
          events.push(...damageResult.events)

          if (damageResult.damageResult) {
            const pendingGroup = pendingDamageGroups.get(
              groupId,
            )
            const damageRecord = {
              damageResult: damageResult.damageResult,
              targetHealthBeforeDamage,
            }

            if (pendingGroup) {
              pendingGroup.damageRecords.push(damageRecord)
            } else {
              pendingDamageGroups.set(groupId, {
                actionId,
                groupId,
                sourceId: status.sourceId,
                damageRecords: [damageRecord],
              })
            }
          }
        } else if (status.payload.type === 'periodic_heal') {
          const actionId =
            status.snapshot.skillContext?.actionId
            ?? status.id
          const healingResult = applyHealingWithPassiveEffects({
            actionId,
            battleConfig,
            battleId,
            combatants: nextCombatants,
            effectExecutionBudget:
              remainingEffectExecutions,
            effectSource: status.snapshot.damageSource,
            nextEffectSequence,
            requestedAmount:
              status.snapshot.sourceHealingPower
              * status.payload.healingMultiplierPerTick
              * status.stacks,
            simulationTimeSeconds,
            sourceId: status.sourceId,
            targetId: status.targetId,
          })

          nextCombatants = healingResult.combatants
          nextEffectSequence =
            healingResult.nextEffectSequence
          remainingEffectExecutions -=
            healingResult.effectExecutions
          events.push(...healingResult.events)
        }

        triggers.push({
          trigger: 'periodic_tick',
          status,
        })
        events.push({
          type: 'periodic_tick',
          sourceId: status.sourceId,
          targetId: status.targetId,
          statusId: status.statusId,
        })
      }

      if (advanced.status) {
        retainedStatuses.push(advanced.status)
      } else {
        events.push({
          type: 'status_expired',
          sourceId: status.sourceId,
          targetId: status.targetId,
          statusId: status.statusId,
        })
        triggers.push({
          trigger: 'status_expired',
          status,
        })
      }
    }

    const finalTarget = nextCombatants.find(
      ({ instanceId }) =>
        instanceId === target.instanceId,
    )
    const targetWasDefeated = finalTarget?.isAlive === false

    if (targetWasDefeated) {
      triggers.push(
        ...createTargetDefeatTriggers(
          originalTarget.statuses,
        ),
      )
    }

    const retainedById = new Map(
      (
        targetWasDefeated
          ? markTargetDefeatHandled(retainedStatuses)
          : retainedStatuses
      ).map((status) => [status.id, status]),
    )

    nextCombatants = nextCombatants.map((combatant) =>
      combatant.instanceId === target.instanceId
        ? {
            ...combatant,
            statuses: combatant.statuses.flatMap((status) => {
              const retained = retainedById.get(status.id)

              return retained ? [retained] : []
            }),
          }
        : combatant
    )
  }

  for (
    const pendingGroup
    of [...pendingDamageGroups.values()].sort(
      (first, second) =>
        first.groupId.localeCompare(second.groupId),
    )
  ) {
    const passiveResult = executeDamageGroupPassives({
      ...pendingGroup,
      battleConfig,
      battleId,
      combatants: nextCombatants,
      effectExecutionBudget: remainingEffectExecutions,
      nextEffectSequence,
    })

    nextCombatants = passiveResult.combatants
    nextEffectSequence = passiveResult.nextEffectSequence
    remainingEffectExecutions -=
      passiveResult.effectExecutions
    events.push(...passiveResult.events)
  }

  return {
    combatants: nextCombatants,
    events,
    nextEffectSequence,
    remainingEffectExecutions,
    triggers,
  }
}
