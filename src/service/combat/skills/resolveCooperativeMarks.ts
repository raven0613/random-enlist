import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import type {
  BattleEvent,
  CombatDamageResult,
  CombatantState,
} from '../battle/combatTypes.ts'
import {
  applyDamage,
} from '../battle/applyCombatDamage.ts'
import {
  applyStatus,
} from '../statuses/applyStatus.ts'
import {
  createStatusAppliedEvents,
} from '../statuses/createStatusAppliedEvents.ts'
import type {
  StatusInstance,
} from '../statuses/statusTypes.ts'
import type {
  PassiveDamageRecord,
} from '../passives/passiveEffectEvents.ts'

interface ResolveCooperativeMarksInput {
  readonly battleConfig: BattleConfig
  readonly combatants: readonly CombatantState[]
  readonly damageResult: CombatDamageResult
  readonly nextEffectSequence: number
}

interface ResolveCooperativeMarksResult {
  readonly combatants: readonly CombatantState[]
  readonly events: readonly BattleEvent[]
  readonly nextEffectSequence: number
  readonly extraDamageRecord?: PassiveDamageRecord
  readonly damageGroupId?: string
}

function transferDefeatedMarks(
  combatants: readonly CombatantState[],
  targetId: string,
): {
  readonly combatants: readonly CombatantState[]
  readonly events: readonly BattleEvent[]
} {
  const defeated = combatants.find(
    ({ instanceId }) => instanceId === targetId,
  )

  if (!defeated || defeated.isAlive) {
    return {
      combatants,
      events: [],
    }
  }

  let nextCombatants = combatants
  const events: BattleEvent[] = []
  const marks = defeated.statuses.filter(
    (status) =>
      status.payload.type === 'cooperative_mark'
      && status.stacks > 0
      && status.transferCount
        < (status.payload.maximumTransfers ?? 0),
  )

  for (const mark of marks) {
    if (mark.payload.type !== 'cooperative_mark') {
      continue
    }
    const payload = mark.payload

    const nextTarget = nextCombatants
      .filter(
        (candidate) =>
          candidate.isAlive
          && candidate.teamId === defeated.teamId
          && candidate.instanceId !== defeated.instanceId
          && Math.abs(
            candidate.positionX - defeated.positionX,
          ) <= (payload.transferMaximumDistance ?? 0),
      )
      .sort(
        (first, second) =>
          Math.abs(first.positionX - defeated.positionX)
          - Math.abs(second.positionX - defeated.positionX)
          || first.instanceId.localeCompare(second.instanceId),
      )[0]

    if (!nextTarget) {
      continue
    }

    const restoredStacks = Math.min(
      payload.maximumRestoredCharges ?? mark.maximumStacks,
      mark.stacks
        + (payload.restoredChargesPerTransfer ?? 0),
    )
    const transferred: StatusInstance = {
      ...mark,
      targetId: nextTarget.instanceId,
      remainingSeconds:
        payload.transferDurationSeconds
        ?? mark.remainingSeconds,
      stacks: restoredStacks,
      transferCount: mark.transferCount + 1,
      targetDefeatHandled: false,
      consumedByIds: [],
    }
    const existing = nextTarget.statuses.find(
      (status) =>
        status.payload.type === 'cooperative_mark'
        && status.sourceId === mark.sourceId,
    )
    const keepTransferred = !existing
      || transferred.stacks > existing.stacks
      || (
        transferred.stacks === existing.stacks
        && transferred.remainingSeconds
          > existing.remainingSeconds
      )

    nextCombatants = nextCombatants.map((combatant) => {
      if (combatant.instanceId === defeated.instanceId) {
        return {
          ...combatant,
          statuses: combatant.statuses.filter(
            ({ id }) => id !== mark.id,
          ),
        }
      }

      if (
        combatant.instanceId !== nextTarget.instanceId
        || !keepTransferred
      ) {
        return combatant
      }

      return {
        ...combatant,
        statuses: [
          ...combatant.statuses.filter(
            (status) =>
              status.payload.type !== 'cooperative_mark'
              || status.sourceId !== mark.sourceId,
          ),
          transferred,
        ],
      }
    })
    if (keepTransferred) {
      events.push(...createStatusAppliedEvents(transferred))
    }
  }

  return {
    combatants: nextCombatants,
    events,
  }
}

function applyCompletionVulnerability(
  combatants: readonly CombatantState[],
  mark: StatusInstance,
  nextEffectSequence: number,
): ResolveCooperativeMarksResult {
  if (
    mark.payload.type !== 'cooperative_mark'
    || !mark.payload.completionVulnerabilityRatio
    || !mark.payload.completionVulnerabilitySeconds
    || !mark.payload.completionVulnerabilityStatusId
  ) {
    return {
      combatants,
      events: [],
      nextEffectSequence,
    }
  }

  const target = combatants.find(
    ({ instanceId }) => instanceId === mark.targetId,
  )

  if (!target?.isAlive) {
    return {
      combatants,
      events: [],
      nextEffectSequence,
    }
  }

  const applied = applyStatus({
    definition: {
      statusId:
        mark.payload.completionVulnerabilityStatusId,
      tags: ['debuff'],
      durationSeconds:
        mark.payload.completionVulnerabilitySeconds,
      maximumStacks: 1,
      stackingGroup:
        mark.payload.completionVulnerabilityStatusId,
      stackingScope: 'global',
      stackingPolicy: 'highest',
      sourceDeathPolicy: 'persist',
      payload: {
        type: 'attribute_modifier',
        attribute: 'damage_taken',
        layer: mark.payload.completionVulnerabilityStatusId,
        operation: 'highest',
        ratio: mark.payload.completionVulnerabilityRatio,
      },
    },
    damageSource: mark.snapshot.damageSource,
    instanceId: `status:${nextEffectSequence}`,
    sourceAttackPower: mark.snapshot.sourceAttackPower,
    sourceDefensePower: mark.snapshot.sourceDefensePower,
    sourceHealingPower: mark.snapshot.sourceHealingPower,
    sourceId: mark.sourceId,
    target,
  })

  return {
    combatants: combatants.map((combatant) =>
      combatant.instanceId === target.instanceId
        ? applied.combatant
        : combatant
    ),
    events: createStatusAppliedEvents(applied.status),
    nextEffectSequence: nextEffectSequence + 1,
  }
}

export function resolveCooperativeMarks({
  battleConfig,
  combatants,
  damageResult,
  nextEffectSequence,
}: ResolveCooperativeMarksInput): ResolveCooperativeMarksResult {
  if (
    damageResult.kind !== 'basic_attack'
    && damageResult.kind !== 'active_skill'
  ) {
    return {
      combatants,
      events: [],
      nextEffectSequence,
    }
  }

  if (damageResult.defeated) {
    const transferred = transferDefeatedMarks(
      combatants,
      damageResult.targetId,
    )

    return {
      combatants: transferred.combatants,
      events: transferred.events,
      nextEffectSequence,
    }
  }

  const target = combatants.find(
    ({ instanceId }) => instanceId === damageResult.targetId,
  )
  const consumer = combatants.find(
    ({ instanceId }) => instanceId === damageResult.sourceId,
  )
  const mark = target?.statuses
    .filter(
      (status) =>
        status.payload.type === 'cooperative_mark'
        && status.stacks > 0
        && !status.consumedByIds?.includes(
          damageResult.sourceId,
        ),
    )
    .sort(
      (first, second) =>
        first.remainingSeconds - second.remainingSeconds
        || first.sourceId.localeCompare(second.sourceId),
    )[0]

  if (
    !target
    || !consumer
    || consumer.teamId === target.teamId
    || !mark
    || consumer.instanceId === mark.sourceId
  ) {
    return {
      combatants,
      events: [],
      nextEffectSequence,
    }
  }

  const remainingStacks = mark.stacks - 1
  let nextCombatants: readonly CombatantState[] =
    combatants.map((combatant) =>
    combatant.instanceId !== target.instanceId
      ? combatant
      : {
          ...combatant,
          statuses: combatant.statuses.flatMap((status) =>
            status.id !== mark.id
              ? [status]
              : remainingStacks > 0
                ? [{
                    ...status,
                    stacks: remainingStacks,
                    consumedByIds: [
                      ...(status.consumedByIds ?? []),
                      consumer.instanceId,
                    ],
                  }]
                : []
          ),
        }
    )
  const extra = applyDamage(
    nextCombatants,
    {
      actionId: damageResult.actionId,
      sourceId: mark.sourceId,
      targetId: target.instanceId,
      kind: 'passive',
      damageSource: mark.snapshot.damageSource,
      rawDamage:
        mark.snapshot.sourceAttackPower
        * (
          mark.payload.type === 'cooperative_mark'
            ? mark.payload.damageMultiplierPerCharge
            : 0
        ),
    },
    battleConfig,
  )
  nextCombatants = extra.combatants
  const events: BattleEvent[] =
    extra.event ? [extra.event] : []
  const extraDamageRecord = extra.damageResult
    ? {
        damageResult: extra.damageResult,
        targetHealthBeforeDamage: target.currentHealth,
      }
    : undefined

  if (
    mark.payload.type === 'cooperative_mark'
    && mark.payload.consumerProgressRatio
    && consumer.instanceId !== mark.sourceId
  ) {
    nextCombatants = nextCombatants.map((combatant) =>
      combatant.instanceId === consumer.instanceId
        ? {
            ...combatant,
            activeSkillProgress: Math.min(
              1,
              combatant.activeSkillProgress
                + (mark.payload.type === 'cooperative_mark'
                  ? mark.payload.consumerProgressRatio ?? 0
                  : 0),
            ),
          }
        : combatant
    )
  }

  if (extra.damageResult?.defeated) {
    const transferred = transferDefeatedMarks(
      nextCombatants,
      target.instanceId,
    )
    nextCombatants = transferred.combatants
    events.push(...transferred.events)
  }

  if (remainingStacks > 0) {
    return {
      combatants: nextCombatants,
      events,
      nextEffectSequence,
      extraDamageRecord,
      damageGroupId:
        `${damageResult.actionId}:cooperative:${mark.id}`,
    }
  }

  const vulnerability = applyCompletionVulnerability(
    nextCombatants,
    mark,
    nextEffectSequence,
  )

  return {
    combatants: vulnerability.combatants,
    events: [...events, ...vulnerability.events],
    nextEffectSequence: vulnerability.nextEffectSequence,
    extraDamageRecord,
    damageGroupId:
      `${damageResult.actionId}:cooperative:${mark.id}`,
  }
}
