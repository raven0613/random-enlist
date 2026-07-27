import type {
  ActiveSkillEffectDefinition,
  ActiveSkillEffectTrigger,
} from '../../../configs/combat/activeSkills.ts'
import type {
  CombatDamageResult,
} from '../battle/combatTypes.ts'

export interface QueuedSkillEffect {
  readonly effect: ActiveSkillEffectDefinition
  readonly effectChain: readonly string[]
  readonly hitTargetIds: readonly string[]
  readonly damageResults: readonly CombatDamageResult[]
}

export function createQueuedSkillEffects(
  effects: readonly ActiveSkillEffectDefinition[],
  trigger: ActiveSkillEffectTrigger,
  hitTargetIds: readonly string[],
  damageResults: readonly CombatDamageResult[],
  parentChain: readonly string[] = [],
  triggerStatusId?: string,
  projectileStage = 'main',
): readonly QueuedSkillEffect[] {
  return effects
    .filter(
      (effect) =>
        effect.trigger === trigger
        && (effect.projectileStage ?? 'main')
          === projectileStage
        && (
          effect.triggerStatusId === undefined
          || effect.triggerStatusId === triggerStatusId
        ),
    )
    .map((effect) => ({
      effect,
      effectChain: [...parentChain, effect.effectId],
      hitTargetIds,
      damageResults,
    }))
}
