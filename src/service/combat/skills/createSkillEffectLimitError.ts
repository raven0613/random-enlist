import type {
  ExecuteSkillEffectsInput,
} from './skillEffectTypes.ts'

export function createSkillEffectLimitError(
  input: ExecuteSkillEffectsInput,
  effectChain: readonly string[],
): Error {
  return new Error(
    `Battle ${input.battleId} exceeded ${input.battleConfig.maximumSkillEffectExecutionsPerStep} skill effect executions for skill ${input.resolvedSkill.id}, source ${input.sourceId}, chain ${effectChain.join(' -> ')}`,
  )
}
