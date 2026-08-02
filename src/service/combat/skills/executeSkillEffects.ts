import { applyDamageWithPassiveEffects } from '../passives/applyDamageWithPassiveEffects.ts'
import type { BattleAreaEffect, BattleEvent, BattleProjectile, CombatDamageResult } from '../battle/combatTypes.ts'
import { evaluateSkillEffectCondition } from './evaluateSkillEffectCondition.ts'
import { selectSkillEffectTargets } from './selectSkillEffectTargets.ts'
import type { ExecuteSkillEffectsInput, SkillEffectExecutionResult } from './skillEffectTypes.ts'
import { getSkillDamageMultiplier } from './getSkillDamageMultiplier.ts'
import { applySkillForcedDisplacement, applySkillSourceMovement } from './applySkillMovementEffect.ts'
import { createQueuedSkillEffects } from './createQueuedSkillEffects.ts'
import { createSkillDamageArea, createSpawnedSkillProjectile } from './createSkillPersistentEffect.ts'
import { applySkillHealingEffect } from './applySkillHealingEffect.ts'
import { applySkillStatusEffect, getStatusApplicationCount } from './applySkillStatusEffect.ts'
import {
  consumeStatusesForDamage,
  transferStatuses,
} from './applySkillStatusCollectionEffect.ts'
import { createSkillEffectLimitError } from './createSkillEffectLimitError.ts'
import {
  extendSkillStatusDurations,
} from './extendSkillStatusDurations.ts'
import {
  executeSkillCompletionPassives,
} from './executeSkillCompletionPassives.ts'
import { createSkillExecutionState } from './createSkillExecutionState.ts'
import { refundActiveSkillCooldown } from './refundActiveSkillCooldown.ts'

export function executeSkillEffects(
  input: ExecuteSkillEffectsInput,
): SkillEffectExecutionResult {
  const effectExecutionBudget =
    input.effectExecutionBudget
    ?? input.battleConfig.maximumSkillEffectExecutionsPerStep
  let combatants = input.combatants
  const {
    impactTargetId,
    initialCombatants,
    initialImpactTarget,
    projectileStage,
    queue,
    sourceStatusStacks,
  } = createSkillExecutionState(input)
  let nextEffectSequence = input.nextEffectSequence
  let effectExecutions = 0
  const events: BattleEvent[] = []
  const damageResults: CombatDamageResult[] = []
  const spawnedAreas: BattleAreaEffect[] = []
  const spawnedProjectiles: BattleProjectile[] = []
  const defeatedTargetIds = new Set<string>()
  const hitTargetIds = new Set(input.hitTargetIds)
  let queuedAfterSkillDamage =
    input.trigger !== 'cast_complete'
    && input.trigger !== 'projectile_hit'
  let queueIndex = 0
  while (
    queueIndex < queue.length
    || !queuedAfterSkillDamage
  ) {
    if (queueIndex >= queue.length) {
      queuedAfterSkillDamage = true
      queue.push(
        ...createQueuedSkillEffects(
          input.resolvedSkill.effects,
          'after_skill_damage',
          [...hitTargetIds],
          damageResults,
          [],
          undefined,
          projectileStage,
        ),
      )
      continue
    }
    const queuedEffect = queue[queueIndex]
    queueIndex += 1
    if (!queuedEffect) {
      continue
    }
    const targets = selectSkillEffectTargets({
      combatants,
      initialCombatants,
      hitTargetIds: queuedEffect.hitTargetIds,
      allHitTargetIds: [...hitTargetIds],
      impactTargetId,
      selectedTargetId: input.selectedTargetId,
      sourceId: input.sourceId,
      target: queuedEffect.effect.target,
    })
    for (
      const [targetIndex, originalTarget]
      of targets.entries()
    ) {
      const target = combatants.find(
        ({ instanceId }) =>
          instanceId === originalTarget.instanceId,
      )
      const initialTarget = initialCombatants.find(
        ({ instanceId }) =>
          instanceId === originalTarget.instanceId,
      )
      const source = combatants.find(
        ({ instanceId }) =>
          instanceId === input.sourceId,
      ) ?? null
      const initialSource = initialCombatants.find(
        ({ instanceId }) =>
          instanceId === input.sourceId,
      ) ?? null
      if (
        !target
        || !initialTarget
        || (
          queuedEffect.effect.condition
          && !evaluateSkillEffectCondition({
            condition: queuedEffect.effect.condition,
            damageResults: queuedEffect.damageResults,
            hitTargetIds: queuedEffect.hitTargetIds,
            source,
            initialSource,
            sourceStatusStacks,
            target,
            initialTarget,
          })
        )
      ) {
        continue
      }
      if (
        effectExecutions
        >= effectExecutionBudget
      ) {
        throw createSkillEffectLimitError(
          input,
          queuedEffect.effectChain,
        )
      }
      effectExecutions += 1
      switch (queuedEffect.effect.type) {
        case 'damage': {
          const result = applyDamageWithPassiveEffects({
            battleConfig: input.battleConfig,
            battleId: input.battleId,
            combatants,
            effectExecutionBudget:
              effectExecutionBudget - effectExecutions,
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
              rawDamage:
                input.sourceAttackPower
                * getSkillDamageMultiplier(
                  queuedEffect.effect,
                  target,
                  input.sourceId,
                  hitTargetIds.size,
                  targetIndex,
                  sourceStatusStacks,
                  initialImpactTarget,
                ),
            },
          })

          combatants = result.combatants
          nextEffectSequence = result.nextEffectSequence
          effectExecutions += result.effectExecutions
          events.push(...result.events)

          if (!result.damageResult) {
            break
          }

          const currentDamageResults = [result.damageResult]

          damageResults.push(result.damageResult)
          hitTargetIds.add(target.instanceId)

          if (result.damageResult.defeated) {
            defeatedTargetIds.add(target.instanceId)
          }

          queue.push(
            ...createQueuedSkillEffects(
              input.resolvedSkill.effects,
              'after_hit',
              [target.instanceId],
              currentDamageResults,
              queuedEffect.effectChain,
              undefined,
              projectileStage,
            ),
            ...createQueuedSkillEffects(
              input.resolvedSkill.effects,
              'after_damage',
              [target.instanceId],
              currentDamageResults,
              queuedEffect.effectChain,
              undefined,
              projectileStage,
            ),
          )

          if (result.damageResult.defeated) {
            queue.push(
              ...createQueuedSkillEffects(
                input.resolvedSkill.effects,
                'target_defeated',
                [target.instanceId],
                currentDamageResults,
                queuedEffect.effectChain,
                undefined,
                projectileStage,
              ),
            )
          }
          break
        }
        case 'heal_max_health_ratio':
        case 'heal':
        case 'heal_from_damage': {
          const result = applySkillHealingEffect({
            activeSkillId: input.resolvedSkill.id,
            actionId: input.actionId,
            battleConfig: input.battleConfig,
            battleId: input.battleId,
            combatants,
            damageResults: queuedEffect.damageResults,
            effect: queuedEffect.effect,
            sourceAttackPower: input.sourceAttackPower,
            sourceHealingPower: input.sourceHealingPower,
            sourceId: input.sourceId,
            target,
            effectExecutionBudget:
              effectExecutionBudget - effectExecutions,
            nextEffectSequence,
            simulationTimeSeconds: input.simulationTimeSeconds,
          })
          combatants = result.combatants
          events.push(...result.events)
          effectExecutions += result.effectExecutions
          nextEffectSequence = result.nextEffectSequence
          break
        }
        case 'apply_status': {
          if (!target.isAlive) {
            break
          }

          const applicationCount = getStatusApplicationCount(
            queuedEffect.effect,
            queuedEffect.hitTargetIds.length,
          )

          if (
            effectExecutions + applicationCount - 1
            > effectExecutionBudget
          ) {
            throw createSkillEffectLimitError(
              input,
              queuedEffect.effectChain,
            )
          }

          const result = applySkillStatusEffect({
            combatants,
            effect: queuedEffect.effect,
            executeInput: input,
            hitTargetCount: queuedEffect.hitTargetIds.length,
            nextEffectSequence,
            targetId: target.instanceId,
          })

          combatants = result.combatants
          events.push(...result.events)
          nextEffectSequence = result.nextEffectSequence
          effectExecutions += result.applicationCount - 1

          for (const statusId of result.maximumStackStatusIds) {
            queue.push(
              ...createQueuedSkillEffects(
                input.resolvedSkill.effects,
                'status_reaches_max_stacks',
                [target.instanceId],
                [],
                queuedEffect.effectChain,
                statusId,
                projectileStage,
              ),
            )
          }
          break
        }
        case 'forced_displacement': {
          const result = applySkillForcedDisplacement({
            actionId: input.actionId,
            activeSkillId: input.resolvedSkill.id,
            battleConfig: input.battleConfig,
            battleId: input.battleId,
            combatants,
            deliveryDirection: input.deliveryDirection,
            effect: queuedEffect.effect,
            effectExecutionBudget:
              effectExecutionBudget - effectExecutions,
            impactTarget: initialImpactTarget,
            source,
            sourceAttackPower: input.sourceAttackPower,
            sourceId: input.sourceId,
            target,
            nextEffectSequence,
            simulationTimeSeconds: input.simulationTimeSeconds,
          })

          combatants = result.combatants
          effectExecutions += result.effectExecutions
          nextEffectSequence = result.nextEffectSequence
          events.push(...result.events)
          damageResults.push(...result.damageResults)

          for (const damageResult of result.damageResults) {
            hitTargetIds.add(damageResult.targetId)

            if (damageResult.defeated) {
              defeatedTargetIds.add(damageResult.targetId)
            }
          }
          break
        }
        case 'refund_active_skill_cooldown': {
          combatants = refundActiveSkillCooldown(
            combatants,
            target.instanceId,
            queuedEffect.effect,
            input.resolvedSkill.cooldownSeconds,
          )
          break
        }
        case 'move_source_to_target': {
          const result = applySkillSourceMovement({
            battleConfig: input.battleConfig,
            battleId: input.battleId,
            combatants,
            effectExecutionBudget:
              effectExecutionBudget - effectExecutions,
            nextEffectSequence,
            simulationTimeSeconds: input.simulationTimeSeconds,
            source,
            target,
          })

          combatants = result.combatants
          effectExecutions += result.effectExecutions
          events.push(...result.events)
          nextEffectSequence = result.nextEffectSequence
          break
        }
        case 'remove_status': {
          const statusId = queuedEffect.effect.statusId

          combatants = combatants.map((combatant) =>
            combatant.instanceId === target.instanceId
              ? {
                  ...combatant,
                  statuses: combatant.statuses.filter(
                    (status) =>
                      status.statusId !== statusId,
                  ),
                }
              : combatant
          )
          break
        }
        case 'launch_projectile': {
          const projectile = createSpawnedSkillProjectile(
            input,
            combatants,
            queuedEffect.effect,
            source,
            target,
            nextEffectSequence,
          )

          if (projectile) {
            spawnedProjectiles.push(projectile)
            events.push({
              type: 'projectile_created',
              projectileId: projectile.id,
              sourceId: input.sourceId,
            })
            nextEffectSequence += 1
          }
          break
        }
        case 'create_damage_area': {
          const area = createSkillDamageArea(
            input,
            queuedEffect.effect,
            source,
            target,
            nextEffectSequence,
          )

          if (area) {
            spawnedAreas.push(area)
            events.push({
              type: 'area_created',
              areaId: area.id,
              sourceId: input.sourceId,
            })
            nextEffectSequence += 1
          }
          break
        }
        case 'consume_statuses_for_damage': {
          const result = consumeStatusesForDamage(
            {
              ...input,
              combatants,
              effectExecutionBudget:
                effectExecutionBudget - effectExecutions,
              hitTargetIds: queuedEffect.hitTargetIds,
              nextEffectSequence,
            },
            queuedEffect.effect,
            target,
          )

          combatants = result.combatants
          effectExecutions += result.effectExecutions
          nextEffectSequence = result.nextEffectSequence
          events.push(...result.events)
          damageResults.push(...result.damageResults)
          result.damageResults.forEach((damageResult) =>
            hitTargetIds.add(damageResult.targetId)
          )
          break
        }
        case 'transfer_statuses': {
          const result = transferStatuses(
            {
              ...input,
              combatants,
              hitTargetIds: queuedEffect.hitTargetIds,
            },
            queuedEffect.effect,
            target,
            nextEffectSequence,
          )

          combatants = result.combatants
          events.push(...result.events)
          nextEffectSequence = result.nextEffectSequence
          break
        }
        case 'extend_status_durations':
          combatants = extendSkillStatusDurations(
            combatants,
            target.instanceId,
            queuedEffect.effect,
          )
          break
      }
    }
  }
  const passiveResult = executeSkillCompletionPassives({
    combatants,
    damageResults,
    effectExecutionBudget:
      effectExecutionBudget - effectExecutions,
    events,
    executeInput: input,
    initialCombatants,
    nextEffectSequence,
  })
  return {
    combatants: passiveResult.combatants,
    events: [...events, ...passiveResult.events],
    nextEffectSequence: passiveResult.nextEffectSequence,
    effectExecutions:
      effectExecutions + passiveResult.effectExecutions,
    spawnedAreas,
    spawnedProjectiles,
    context: {
      actionId: input.actionId,
      castId: input.castId,
      sourceId: input.sourceId,
      selectedTargetId: input.selectedTargetId,
      hitTargetIds: [...hitTargetIds],
      damageResults,
      defeatedTargetIds: [...defeatedTargetIds],
      resolvedSkill: input.resolvedSkill,
      simulationTimeSeconds: input.simulationTimeSeconds,
    },
  }
}
