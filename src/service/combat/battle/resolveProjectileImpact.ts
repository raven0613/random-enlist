import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import {
  executeSkillEffects,
} from '../skills/executeSkillEffects.ts'
import {
  applyDamage,
} from './applyCombatDamage.ts'
import {
  executeBasicAttackReceivedEffects,
} from '../skills/executeBasicAttackReceivedEffects.ts'
import {
  executeDamageGroupPassives,
  executePassiveEffects,
} from '../passives/executePassiveEffects.ts'
import type {
  BattleEvent,
  BattleAreaEffect,
  BattleProjectile,
  CombatantState,
} from './combatTypes.ts'

interface ResolveProjectileImpactInput {
  readonly battleConfig: BattleConfig
  readonly battleId: string
  readonly combatants: readonly CombatantState[]
  readonly effectExecutionBudget: number
  readonly impactTargetId: string
  readonly nextEffectSequence: number
  readonly projectile: BattleProjectile
  readonly simulationTimeSeconds: number
}

interface ProjectileImpactResult {
  readonly combatants: readonly CombatantState[]
  readonly events: readonly BattleEvent[]
  readonly nextEffectSequence: number
  readonly effectExecutions: number
  readonly spawnedAreas: readonly BattleAreaEffect[]
  readonly spawnedProjectiles: readonly BattleProjectile[]
}

export function resolveProjectileImpact({
  battleConfig,
  battleId,
  combatants,
  effectExecutionBudget,
  impactTargetId,
  nextEffectSequence,
  projectile,
  simulationTimeSeconds,
}: ResolveProjectileImpactInput): ProjectileImpactResult {
  if (projectile.payload.type === 'basic_attack_damage') {
    const targetHealthBeforeDamage =
      combatants.find(
        ({ instanceId }) => instanceId === impactTargetId,
      )?.currentHealth ?? 0
    const result = applyDamage(
      combatants,
      {
        actionId: projectile.payload.actionId,
        sourceId: projectile.sourceId,
        targetId: impactTargetId,
        kind: 'basic_attack',
        damageSource: {
          type: 'basic_attack',
          basicAttackId: projectile.payload.basicAttackId,
        },
        rawDamage: projectile.payload.rawDamage,
      },
      battleConfig,
    )
    const passiveResult = result.damageResult
      ? executePassiveEffects({
          battleConfig,
          battleId,
          combatants: result.combatants,
          effectExecutionBudget,
          event: {
            type: 'damage_completed',
            damageResult: result.damageResult,
            targetHealthBeforeDamage,
          },
          nextEffectSequence,
        })
      : {
          combatants: result.combatants,
          events: [],
          nextEffectSequence,
          effectExecutions: 0,
        }
    const damageGroupResult = result.damageResult
      ? executeDamageGroupPassives({
          actionId: result.damageResult.actionId,
          battleConfig,
          battleId,
          combatants: passiveResult.combatants,
          damageRecords: [{
            damageResult: result.damageResult,
            targetHealthBeforeDamage,
          }],
          effectExecutionBudget:
            effectExecutionBudget
            - passiveResult.effectExecutions,
          groupId: result.damageResult.actionId,
          nextEffectSequence:
            passiveResult.nextEffectSequence,
          sourceId: projectile.sourceId,
        })
      : {
          combatants: passiveResult.combatants,
          events: [],
          nextEffectSequence:
            passiveResult.nextEffectSequence,
          effectExecutions: 0,
        }
    const reaction = executeBasicAttackReceivedEffects({
      attackerId: projectile.sourceId,
      battleConfig,
      battleId,
      combatants: damageGroupResult.combatants,
      effectExecutionBudget:
        effectExecutionBudget
        - passiveResult.effectExecutions
        - damageGroupResult.effectExecutions,
      nextEffectSequence:
        damageGroupResult.nextEffectSequence,
      simulationTimeSeconds,
      targetId: impactTargetId,
    })

    return {
      combatants: reaction.combatants,
      events: [
        ...(result.event ? [result.event] : []),
        ...passiveResult.events,
        ...damageGroupResult.events,
        ...reaction.events,
      ],
      nextEffectSequence: reaction.nextEffectSequence,
      effectExecutions:
        passiveResult.effectExecutions
        + damageGroupResult.effectExecutions
        + reaction.effectExecutions,
      spawnedAreas: [],
      spawnedProjectiles: [],
    }
  }

  const result = executeSkillEffects({
    actionId: projectile.payload.actionId,
    battleConfig,
    battleId,
    castId: projectile.payload.castId,
    combatants,
    deliveryDirection: projectile.direction,
    effectExecutionBudget,
    hitTargetIds: [impactTargetId],
    nextEffectSequence,
    resolvedSkill: projectile.payload.resolvedSkill,
    selectedTargetId: projectile.payload.selectedTargetId,
    simulationTimeSeconds:
      projectile.payload.simulationTimeSeconds,
    sourceAttackAttribute:
      projectile.payload.sourceAttackAttribute,
    sourceAttackPower: projectile.payload.sourceAttackPower,
    sourceDefensePower:
      projectile.payload.sourceDefensePower,
    sourceHealingPower:
      projectile.payload.sourceHealingPower,
    sourceStatusStacks:
      projectile.payload.sourceStatusStacks,
    projectileStage:
      projectile.payload.projectileStage,
    sourceId: projectile.sourceId,
    trigger: 'projectile_hit',
  })

  return {
    combatants: result.combatants,
    events: result.events,
    nextEffectSequence: result.nextEffectSequence,
    effectExecutions: result.effectExecutions,
    spawnedAreas: result.spawnedAreas,
    spawnedProjectiles: result.spawnedProjectiles,
  }
}
