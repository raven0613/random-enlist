import {
  applyDamage,
} from '../battle/applyCombatDamage.ts'
import {
  resolveCooperativeMarks,
} from '../skills/resolveCooperativeMarks.ts'
import {
  executeDamageGroupPassives,
  executePassiveEffects,
} from './executePassiveEffects.ts'
import type {
  ApplyDamageWithPassiveEffectsInput,
  PassiveDamageExecutionResult,
} from './passiveExecutionTypes.ts'

export function applyDamageWithPassiveEffects(
  input: ApplyDamageWithPassiveEffectsInput,
): PassiveDamageExecutionResult {
  const targetHealthBeforeDamage =
    input.combatants.find(
      ({ instanceId }) =>
        instanceId === input.request.targetId,
    )?.currentHealth ?? 0
  const damage = applyDamage(
    input.combatants,
    input.request,
    input.battleConfig,
  )

  if (!damage.damageResult) {
    return {
      combatants: damage.combatants,
      damageResult: null,
      events: damage.event ? [damage.event] : [],
      nextEffectSequence: input.nextEffectSequence,
      effectExecutions: 0,
    }
  }

  const passive = executePassiveEffects({
    battleConfig: input.battleConfig,
    battleId: input.battleId,
    combatants: damage.combatants,
    effectExecutionBudget: input.effectExecutionBudget,
    event: {
      type: 'damage_completed',
      damageResult: damage.damageResult,
      targetHealthBeforeDamage,
    },
    nextEffectSequence: input.nextEffectSequence,
    effectChain: input.effectChain,
  })
  const cooperativeMark = resolveCooperativeMarks({
    battleConfig: input.battleConfig,
    combatants: passive.combatants,
    damageResult: damage.damageResult,
    nextEffectSequence: passive.nextEffectSequence,
  })

  if (!cooperativeMark.extraDamageRecord) {
    return {
      ...passive,
      combatants: cooperativeMark.combatants,
      damageResult: damage.damageResult,
      events: [
        ...(damage.event ? [damage.event] : []),
        ...passive.events,
        ...cooperativeMark.events,
      ],
      nextEffectSequence:
        cooperativeMark.nextEffectSequence,
    }
  }
  if (
    input.effectExecutionBudget - passive.effectExecutions
    <= 0
  ) {
    throw new Error(
      `Battle ${input.battleId} cooperative mark damage exceeded `
      + `the remaining effect execution budget for action `
      + damage.damageResult.actionId,
    )
  }

  const cooperativePassive = executePassiveEffects({
    battleConfig: input.battleConfig,
    battleId: input.battleId,
    combatants: cooperativeMark.combatants,
    effectExecutionBudget:
      input.effectExecutionBudget
      - passive.effectExecutions - 1,
    event: {
      type: 'damage_completed',
      ...cooperativeMark.extraDamageRecord,
      groupId: cooperativeMark.damageGroupId,
    },
    nextEffectSequence:
      cooperativeMark.nextEffectSequence,
    effectChain: input.effectChain,
  })
  const cooperativeGroup = executeDamageGroupPassives({
    battleConfig: input.battleConfig,
    battleId: input.battleId,
    combatants: cooperativePassive.combatants,
    damageRecords: [cooperativeMark.extraDamageRecord],
    effectChain: input.effectChain,
    effectExecutionBudget:
      input.effectExecutionBudget
      - passive.effectExecutions
      - cooperativePassive.effectExecutions - 1,
    groupId:
      cooperativeMark.damageGroupId
      ?? damage.damageResult.actionId,
    actionId: damage.damageResult.actionId,
    nextEffectSequence:
      cooperativePassive.nextEffectSequence,
    sourceId:
      cooperativeMark.extraDamageRecord.damageResult.sourceId,
  })

  return {
    combatants: cooperativeGroup.combatants,
    damageResult: damage.damageResult,
    events: [
      ...(damage.event ? [damage.event] : []),
      ...passive.events,
      ...cooperativeMark.events,
      ...cooperativePassive.events,
      ...cooperativeGroup.events,
    ],
    nextEffectSequence:
      cooperativeGroup.nextEffectSequence,
    effectExecutions:
      passive.effectExecutions
      + cooperativePassive.effectExecutions
      + cooperativeGroup.effectExecutions + 1,
  }
}
