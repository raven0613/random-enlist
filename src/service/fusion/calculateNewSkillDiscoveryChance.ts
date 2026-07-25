import type {
  FusionConfig,
} from '../../configs/fusion/fusionConfig.ts'

interface CalculateNewSkillDiscoveryChanceOptions {
  readonly config: FusionConfig
  readonly materialCount: number
}

type ProbabilityFieldName =
  | 'baseNewSkillDiscoveryChance'
  | 'additionalNewSkillDiscoveryChancePerExtraMaterial'
  | 'maximumNewSkillDiscoveryChance'

function validateProbability(
  config: FusionConfig,
  fieldName: ProbabilityFieldName,
): void {
  const probability = config[fieldName]

  if (
    !Number.isFinite(probability)
    || probability < 0
    || probability > 1
  ) {
    throw new Error(
      `Cannot calculate new skill discovery chance: ${fieldName} must be between 0 and 1`,
    )
  }
}

export function calculateNewSkillDiscoveryChance({
  config,
  materialCount,
}: CalculateNewSkillDiscoveryChanceOptions): number {
  if (
    !Number.isSafeInteger(materialCount)
    || materialCount < 1
  ) {
    throw new Error(
      'Cannot calculate new skill discovery chance: material count must be a positive integer',
    )
  }

  validateProbability(config, 'baseNewSkillDiscoveryChance')
  validateProbability(
    config,
    'additionalNewSkillDiscoveryChancePerExtraMaterial',
  )
  validateProbability(config, 'maximumNewSkillDiscoveryChance')

  if (
    config.baseNewSkillDiscoveryChance
    > config.maximumNewSkillDiscoveryChance
  ) {
    throw new Error(
      'Cannot calculate new skill discovery chance: baseNewSkillDiscoveryChance must not exceed maximumNewSkillDiscoveryChance',
    )
  }

  return Math.min(
    config.baseNewSkillDiscoveryChance
      + config.additionalNewSkillDiscoveryChancePerExtraMaterial
        * (materialCount - 1),
    config.maximumNewSkillDiscoveryChance,
  )
}
