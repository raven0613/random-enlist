import type {
  ActiveSkillEffectDefinition,
} from '../../../configs/combat/activeSkills.ts'
import {
  calculateCombatDamage,
  createDamageEvent,
} from '../battle/applyCombatDamage.ts'
import {
  applyDamageWithPassiveEffects,
} from '../passives/applyDamageWithPassiveEffects.ts'
import type {
  BattleEvent,
  CombatDamageResult,
  CombatantState,
} from '../battle/combatTypes.ts'
import type {
  StatusInstance,
} from '../statuses/statusTypes.ts'
import {
  createStatusAppliedEvents,
} from '../statuses/createStatusAppliedEvents.ts'
import type {
  ExecuteSkillEffectsInput,
} from './skillEffectTypes.ts'

type ConsumeStatusesEffect = Extract<
  ActiveSkillEffectDefinition,
  { readonly type: 'consume_statuses_for_damage' }
>
type TransferStatusesEffect = Extract<
  ActiveSkillEffectDefinition,
  { readonly type: 'transfer_statuses' }
>

function getMatchingStatuses(
  input: ExecuteSkillEffectsInput,
  target: CombatantState,
  statusId: string,
): readonly StatusInstance[] {
  const current = target.statuses.filter(
    (status) =>
      status.statusId === statusId
      && status.sourceId === input.sourceId,
  )

  return current.length > 0
    ? current
    : (input.triggerStatuses ?? []).filter(
        (status) =>
          status.statusId === statusId
          && status.sourceId === input.sourceId,
      )
}

function removeMatchingStatuses(
  combatants: readonly CombatantState[],
  targetId: string,
  sourceId: string,
  statusId: string,
): readonly CombatantState[] {
  return combatants.map((combatant) =>
    combatant.instanceId === targetId
      ? {
          ...combatant,
          statuses: combatant.statuses.filter(
            (status) =>
              status.statusId !== statusId
              || status.sourceId !== sourceId,
          ),
        }
      : combatant
  )
}

export function consumeStatusesForDamage(
  input: ExecuteSkillEffectsInput,
  effect: ConsumeStatusesEffect,
  target: CombatantState,
): {
  readonly combatants: readonly CombatantState[]
  readonly damageResults: readonly CombatDamageResult[]
  readonly effectExecutions: number
  readonly events: readonly BattleEvent[]
  readonly nextEffectSequence: number
} {
  let combatants = input.combatants
  let effectExecutions = 0
  let nextEffectSequence = input.nextEffectSequence
  const damageResults: CombatDamageResult[] = []
  const events: BattleEvent[] = []
  const statuses = getMatchingStatuses(
    input,
    target,
    effect.statusId,
  )
  const defeatedMultiplier = target.isAlive
    ? 1
    : effect.defeatedTargetMultiplier ?? 0

  for (const status of statuses) {
    const rawDamage =
      status.snapshot.sourceAttackPower
      * effect.damageMultiplierPerSnapshotStack
      * status.stacks
      * defeatedMultiplier

    if (rawDamage <= 0) {
      continue
    }

    if (target.isAlive) {
      const result = applyDamageWithPassiveEffects({
        battleConfig: input.battleConfig,
        battleId: input.battleId,
        combatants,
        effectExecutionBudget:
          (
            input.effectExecutionBudget
            ?? input.battleConfig
              .maximumSkillEffectExecutionsPerStep
          ) - effectExecutions,
        nextEffectSequence,
        request: {
          actionId: input.actionId,
          sourceId: input.sourceId,
          targetId: target.instanceId,
          kind: 'active_skill',
          damageSource: {
            type: 'active_skill',
            activeSkillId: input.resolvedSkill.id,
          },
          rawDamage,
        },
      })

      combatants = result.combatants
      effectExecutions += result.effectExecutions
      nextEffectSequence = result.nextEffectSequence
      if (result.damageResult) {
        damageResults.push(result.damageResult)
      }
      events.push(...result.events)
      continue
    }

    const finalDamage = calculateCombatDamage(
      combatants,
      {
        actionId: input.actionId,
        sourceId: input.sourceId,
        targetId: target.instanceId,
        kind: 'active_skill',
        damageSource: {
          type: 'active_skill',
          activeSkillId: input.resolvedSkill.id,
        },
        rawDamage,
      },
      input.battleConfig,
      true,
    )

    if (finalDamage === null) {
      continue
    }

    const damageResult = {
      actionId: input.actionId,
      sourceId: input.sourceId,
      targetId: target.instanceId,
      kind: 'active_skill',
      damageSource: {
        type: 'active_skill',
        activeSkillId: input.resolvedSkill.id,
      },
      rawDamage,
      finalDamage,
      shieldAbsorbed: 0,
      actualHealthDamage: 0,
      defeated: false,
    } as const
    damageResults.push(damageResult)
    events.push(createDamageEvent(damageResult))
  }

  return {
    combatants: removeMatchingStatuses(
      combatants,
      target.instanceId,
      input.sourceId,
      effect.statusId,
    ),
    damageResults,
    effectExecutions,
    events,
    nextEffectSequence,
  }
}

function resetPeriodicTick(
  status: StatusInstance,
): number | null {
  return status.payload.type === 'periodic_damage'
    || status.payload.type === 'periodic_heal'
    ? status.payload.intervalSeconds
    : null
}

export function transferStatuses(
  input: ExecuteSkillEffectsInput,
  effect: TransferStatusesEffect,
  target: CombatantState,
  nextEffectSequence: number,
): {
  readonly combatants: readonly CombatantState[]
  readonly events: readonly BattleEvent[]
  readonly nextEffectSequence: number
} {
  const defeatedTargetId = input.hitTargetIds[0]

  if (!defeatedTargetId) {
    return {
      combatants: input.combatants,
      events: [],
      nextEffectSequence,
    }
  }

  const defeatedTarget = input.combatants.find(
    ({ instanceId }) => instanceId === defeatedTargetId,
  )

  if (!defeatedTarget) {
    return {
      combatants: input.combatants,
      events: [],
      nextEffectSequence,
    }
  }

  const sourceStatuses = getMatchingStatuses(
    input,
    defeatedTarget,
    effect.statusId,
  ).filter(
    ({ transferCount }) =>
      transferCount < effect.maximumTransfers,
  ).slice(0, effect.maximumStacksToTransfer)

  if (sourceStatuses.length === 0) {
    return {
      combatants: input.combatants,
      events: [],
      nextEffectSequence,
    }
  }

  const existingStatuses = target.statuses.filter(
    (status) =>
      status.statusId === effect.statusId
      && status.sourceId === input.sourceId,
  )
  const capacity = Math.max(
    0,
    effect.maximumTargetStacks - existingStatuses.length,
  )
  let sequence = nextEffectSequence
  const transferred = sourceStatuses
    .slice(0, capacity)
    .map((status) => ({
      ...status,
      id: `status:${sequence++}`,
      targetId: target.instanceId,
      remainingSeconds: effect.durationSeconds,
      nextPeriodicTickSeconds: resetPeriodicTick(status),
      transferCount: status.transferCount + 1,
      targetDefeatHandled: false,
    }))
  const refreshedIds = new Set(
    existingStatuses.map(({ id }) => id),
  )
  let combatants = removeMatchingStatuses(
    input.combatants,
    defeatedTargetId,
    input.sourceId,
    effect.statusId,
  )

  combatants = combatants.map((combatant) =>
    combatant.instanceId === target.instanceId
      ? {
          ...combatant,
          statuses: [
            ...combatant.statuses.map((status) =>
              refreshedIds.has(status.id)
                ? {
                    ...status,
                    remainingSeconds: effect.durationSeconds,
                  }
                : status
            ),
            ...transferred,
          ],
        }
      : combatant
  )

  return {
    combatants,
    events: transferred.flatMap((status) =>
      createStatusAppliedEvents(status)
    ),
    nextEffectSequence: sequence,
  }
}
