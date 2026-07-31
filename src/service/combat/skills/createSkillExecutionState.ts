import {
  createQueuedSkillEffects,
} from './createQueuedSkillEffects.ts'
import type {
  ExecuteSkillEffectsInput,
} from './skillEffectTypes.ts'

export function createSkillExecutionState(
  input: ExecuteSkillEffectsInput,
) {
  const projectileStage = input.projectileStage ?? 'main'
  const sourceStatusStacks =
    input.sourceStatusStacks
    ?? Object.fromEntries(
      input.combatants
        .find(
          ({ instanceId }) => instanceId === input.sourceId,
        )
        ?.statuses.map((status) => [
          status.statusId,
          status.stacks,
        ]) ?? [],
    )
  const impactTargetId = input.hitTargetIds[0] ?? null

  return {
    impactTargetId,
    initialCombatants: input.combatants,
    initialImpactTarget: input.combatants.find(
      ({ instanceId }) => instanceId === impactTargetId,
    ) ?? null,
    projectileStage,
    queue: [...createQueuedSkillEffects(
      input.resolvedSkill.effects,
      input.trigger,
      input.hitTargetIds,
      [],
      [],
      input.triggerStatusId,
      projectileStage,
    )],
    sourceStatusStacks,
  }
}
