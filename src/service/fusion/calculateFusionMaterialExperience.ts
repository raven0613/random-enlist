import type {
  FusionConfig,
} from '../../configs/fusion/fusionConfig.ts'

export interface FusionMaterialExperience {
  readonly baseSkillExperience: number
  readonly recoveredSkillExperience: number
  readonly totalSkillExperience: number
}

function assertPositiveFiniteNumber(
  value: number,
  fieldName: string,
): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(
      `Cannot calculate fusion material experience: ${fieldName} must be a finite positive number`,
    )
  }
}

export function calculateRosterMaterialExperience(
  lifetimeFusionExperienceReceived: number,
  config: FusionConfig,
): FusionMaterialExperience {
  if (
    !Number.isInteger(lifetimeFusionExperienceReceived)
    || lifetimeFusionExperienceReceived < 0
  ) {
    throw new Error(
      'Cannot calculate fusion material experience: lifetimeFusionExperienceReceived must be a non-negative integer',
    )
  }

  const {
    rosterMaterialBaseSkillExperience,
    rosterMaterialLifetimeFusionExperienceRecoveryRatio,
  } = config

  assertPositiveFiniteNumber(
    rosterMaterialBaseSkillExperience,
    'rosterMaterialBaseSkillExperience',
  )

  if (
    !Number.isFinite(
      rosterMaterialLifetimeFusionExperienceRecoveryRatio,
    )
    || rosterMaterialLifetimeFusionExperienceRecoveryRatio < 0
    || rosterMaterialLifetimeFusionExperienceRecoveryRatio > 1
  ) {
    throw new Error(
      'Cannot calculate fusion material experience: rosterMaterialLifetimeFusionExperienceRecoveryRatio must be between 0 and 1',
    )
  }

  const recoveredSkillExperience = Math.ceil(
    lifetimeFusionExperienceReceived
    * rosterMaterialLifetimeFusionExperienceRecoveryRatio,
  )

  return {
    baseSkillExperience: rosterMaterialBaseSkillExperience,
    recoveredSkillExperience,
    totalSkillExperience:
      rosterMaterialBaseSkillExperience + recoveredSkillExperience,
  }
}

export function calculateCandidateMaterialExperience(
  config: FusionConfig,
): FusionMaterialExperience {
  assertPositiveFiniteNumber(
    config.candidateMaterialBaseSkillExperience,
    'candidateMaterialBaseSkillExperience',
  )

  return {
    baseSkillExperience:
      config.candidateMaterialBaseSkillExperience,
    recoveredSkillExperience: 0,
    totalSkillExperience:
      config.candidateMaterialBaseSkillExperience,
  }
}
