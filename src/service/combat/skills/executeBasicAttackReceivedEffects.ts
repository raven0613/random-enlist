import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import {
  getActiveSkillDamageSnapshotMultiplier,
} from '../passives/passiveModifiers.ts'
import type {
  BattleEvent,
  CombatantState,
} from '../battle/combatTypes.ts'
import {
  getStatusAttributeMultiplier,
} from '../statuses/statusQueries.ts'
import {
  executeSkillEffects,
} from './executeSkillEffects.ts'

interface ExecuteBasicAttackReceivedEffectsInput {
  readonly attackerId: string
  readonly battleConfig: BattleConfig
  readonly battleId: string
  readonly combatants: readonly CombatantState[]
  readonly effectExecutionBudget: number
  readonly nextEffectSequence: number
  readonly simulationTimeSeconds: number
  readonly targetId: string
}

interface ExecuteBasicAttackReceivedEffectsResult {
  readonly combatants: readonly CombatantState[]
  readonly events: readonly BattleEvent[]
  readonly nextEffectSequence: number
  readonly effectExecutions: number
}

export function executeBasicAttackReceivedEffects({
  attackerId,
  battleConfig,
  battleId,
  combatants,
  effectExecutionBudget,
  nextEffectSequence,
  simulationTimeSeconds,
  targetId,
}: ExecuteBasicAttackReceivedEffectsInput): ExecuteBasicAttackReceivedEffectsResult {
  const target = combatants.find(
    ({ instanceId }) => instanceId === targetId,
  )

  if (
    !target?.isAlive
    || !target.resolvedActiveSkill.effects.some(
      ({ trigger }) => trigger === 'source_hit_by_basic',
    )
  ) {
    return {
      combatants,
      events: [],
      nextEffectSequence,
      effectExecutions: 0,
    }
  }

  const sourceAttackAttribute =
    target.stats.attack
    * getStatusAttributeMultiplier(target.statuses, 'attack')

  return executeSkillEffects({
    actionId: `reaction:${nextEffectSequence}`,
    battleConfig,
    battleId,
    castId: `reaction-cast:${nextEffectSequence}`,
    combatants,
    deliveryDirection: null,
    effectExecutionBudget,
    hitTargetIds: [attackerId],
    nextEffectSequence: nextEffectSequence + 1,
    resolvedSkill: target.resolvedActiveSkill,
    selectedTargetId: attackerId,
    simulationTimeSeconds,
    sourceAttackAttribute,
    sourceAttackPower:
      sourceAttackAttribute
      * getStatusAttributeMultiplier(
        target.statuses,
        'damage_dealt',
      )
      * getActiveSkillDamageSnapshotMultiplier(
        target.passiveCombatProfile,
      ),
    sourceDefensePower:
      target.stats.defense
      * getStatusAttributeMultiplier(
        target.statuses,
        'defense',
      ),
    sourceHealingPower:
      sourceAttackAttribute,
    sourceId: targetId,
    trigger: 'source_hit_by_basic',
  })
}
