import type {
  ActiveSkillEffectDefinition,
} from '../../../configs/combat/activeSkills.ts'
import type {
  BattleEvent,
  CombatantState,
} from '../battle/combatTypes.ts'
import {
  applyStatus,
} from '../statuses/applyStatus.ts'
import type {
  ExecuteSkillEffectsInput,
} from './skillEffectTypes.ts'

type ApplyStatusEffect = Extract<
  ActiveSkillEffectDefinition,
  { readonly type: 'apply_status' }
>

interface ApplySkillStatusEffectInput {
  readonly combatants: readonly CombatantState[]
  readonly effect: ApplyStatusEffect
  readonly executeInput: ExecuteSkillEffectsInput
  readonly hitTargetCount: number
  readonly nextEffectSequence: number
  readonly targetId: string
}

export function getStatusApplicationCount(
  effect: ApplyStatusEffect,
  hitTargetCount: number,
): number {
  return effect.applicationsPerTarget?.type === 'hit_count'
    ? Math.min(
        hitTargetCount,
        effect.applicationsPerTarget.maximum,
      )
    : 1
}

export function applySkillStatusEffect({
  combatants,
  effect,
  executeInput,
  hitTargetCount,
  nextEffectSequence,
  targetId,
}: ApplySkillStatusEffectInput): {
  readonly applicationCount: number
  readonly combatants: readonly CombatantState[]
  readonly events: readonly BattleEvent[]
  readonly maximumStackStatusIds: readonly string[]
  readonly nextEffectSequence: number
} {
  let nextCombatants = combatants
  let sequence = nextEffectSequence
  const events: BattleEvent[] = []
  const maximumStackStatusIds: string[] = []
  const applicationCount = getStatusApplicationCount(
    effect,
    hitTargetCount,
  )

  for (
    let applicationIndex = 0;
    applicationIndex < applicationCount;
    applicationIndex += 1
  ) {
    const target = nextCombatants.find(
      ({ instanceId }) => instanceId === targetId,
    )

    if (!target?.isAlive) {
      break
    }

    const application = applyStatus({
      definition: effect.status,
      damageSource: {
        type: 'active_skill',
        activeSkillId: executeInput.resolvedSkill.id,
      },
      instanceId: `status:${sequence}`,
      sourceAttackAttribute:
        executeInput.sourceAttackAttribute,
      sourceAttackPower: executeInput.sourceAttackPower,
      sourceDefensePower: executeInput.sourceDefensePower,
      sourceHealingPower: executeInput.sourceHealingPower,
      sourceId: executeInput.sourceId,
      skillContext: {
        actionId: executeInput.actionId,
        castId: executeInput.castId,
        resolvedSkill: executeInput.resolvedSkill,
        selectedTargetId: executeInput.selectedTargetId,
        simulationTimeSeconds:
          executeInput.simulationTimeSeconds,
      },
      target,
    })

    nextCombatants = nextCombatants.map((combatant) =>
      combatant.instanceId === targetId
        ? application.combatant
        : combatant
    )
    events.push({
      type: 'status_applied',
      sourceId: executeInput.sourceId,
      targetId,
      statusId: application.status.statusId,
    })
    sequence += 1

    if (application.reachedMaximumStacks) {
      maximumStackStatusIds.push(
        application.status.statusId,
      )
    }
  }

  return {
    applicationCount,
    combatants: nextCombatants,
    events,
    maximumStackStatusIds,
    nextEffectSequence: sequence,
  }
}
