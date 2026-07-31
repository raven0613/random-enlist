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
import type {
  BattleAreaEffect,
  BattleEvent,
  CombatantState,
} from './combatTypes.ts'

interface AdvanceAreaEffectsInput {
  readonly areas: readonly BattleAreaEffect[]
  readonly battleConfig: BattleConfig
  readonly battleId?: string
  readonly combatants: readonly CombatantState[]
  readonly effectExecutionBudget?: number
  readonly elapsedSeconds: number
  readonly nextEffectSequence?: number
}

interface AdvanceAreaEffectsResult {
  readonly areas: readonly BattleAreaEffect[]
  readonly combatants: readonly CombatantState[]
  readonly events: readonly BattleEvent[]
  readonly nextEffectSequence: number
  readonly remainingEffectExecutions: number
}

function getTickCount(
  area: BattleAreaEffect,
  effectiveElapsedSeconds: number,
): number {
  if (
    area.nextTickSeconds
    > effectiveElapsedSeconds + Number.EPSILON
  ) {
    return 0
  }

  return 1 + Math.floor(
    (
      effectiveElapsedSeconds
      - area.nextTickSeconds
      + Number.EPSILON
    ) / area.intervalSeconds,
  )
}

export function advanceAreaEffects({
  areas,
  battleConfig,
  battleId = 'area-advance',
  combatants,
  effectExecutionBudget =
    battleConfig.maximumSkillEffectExecutionsPerStep,
  elapsedSeconds,
  nextEffectSequence: initialEffectSequence = 1,
}: AdvanceAreaEffectsInput): AdvanceAreaEffectsResult {
  let nextCombatants = combatants
  let nextEffectSequence = initialEffectSequence
  let remainingEffectExecutions = effectExecutionBudget
  const nextAreas: BattleAreaEffect[] = []
  const events: BattleEvent[] = []

  for (const area of areas) {
    const effectiveElapsedSeconds = Math.min(
      elapsedSeconds,
      area.remainingSeconds,
    )
    const tickCount = getTickCount(
      area,
      effectiveElapsedSeconds,
    )

    for (let tickIndex = 0; tickIndex < tickCount; tickIndex += 1) {
      const combatantsAtTickStart = nextCombatants
      const damageRecords: PassiveDamageRecord[] = []
      const targetIds = nextCombatants
        .filter(
          (combatant) =>
            combatant.isAlive
            && combatant.teamId !== area.sourceTeamId
            && Math.abs(
              combatant.positionX - area.positionX,
            ) <= area.radius,
        )
        .sort(
          (first, second) =>
            first.instanceId.localeCompare(second.instanceId),
        )
        .map(({ instanceId }) => instanceId)

      for (const targetId of targetIds) {
        const result = applyDamageWithPassiveEffects({
          battleConfig,
          battleId,
          combatants: nextCombatants,
          effectExecutionBudget:
            remainingEffectExecutions,
          nextEffectSequence,
          request: {
            actionId: area.actionId,
            sourceId: area.sourceId,
            targetId,
            kind: 'area',
            damageSource:
              area.damageSource
              ?? {
                type: 'system',
                sourceId: area.actionId,
              },
            rawDamage: area.rawDamagePerTick,
          },
        })

        nextCombatants = result.combatants
        nextEffectSequence = result.nextEffectSequence
        remainingEffectExecutions -=
          result.effectExecutions
        events.push(...result.events)

        if (result.damageResult) {
          damageRecords.push({
            damageResult: result.damageResult,
            targetHealthBeforeDamage:
              combatantsAtTickStart.find(
                ({ instanceId }) => instanceId === targetId,
              )?.currentHealth ?? 0,
          })
        }
      }
      const damageGroupResult = executeDamageGroupPassives({
        actionId: area.actionId,
        battleConfig,
        battleId,
        combatants: nextCombatants,
        damageRecords,
        effectExecutionBudget: remainingEffectExecutions,
        groupId:
          `${area.id}:tick:`
          + `${area.remainingSeconds}:${tickIndex}`,
        nextEffectSequence,
        sourceId: area.sourceId,
      })
      nextCombatants = damageGroupResult.combatants
      nextEffectSequence =
        damageGroupResult.nextEffectSequence
      remainingEffectExecutions -=
        damageGroupResult.effectExecutions
      events.push(...damageGroupResult.events)

      events.push({
        type: 'area_tick',
        areaId: area.id,
        sourceId: area.sourceId,
      })
    }

    const remainingSeconds =
      area.remainingSeconds - elapsedSeconds

    if (remainingSeconds > Number.EPSILON) {
      nextAreas.push({
        ...area,
        remainingSeconds,
        nextTickSeconds:
          area.nextTickSeconds
          + tickCount * area.intervalSeconds
          - effectiveElapsedSeconds,
      })
    }
  }

  return {
    areas: nextAreas,
    combatants: nextCombatants,
    events,
    nextEffectSequence,
    remainingEffectExecutions,
  }
}
