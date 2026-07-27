import {
  PASSIVE_ABILITY_MAX_LEVEL,
} from '../combat/passiveAbilities.ts'

export interface SkillProgressionConfig {
  readonly maximumLevel: number
  readonly experienceRequiredByLevel: readonly number[]
}

export interface FusionConfig {
  readonly activeSkillProgression: SkillProgressionConfig
  readonly passiveAbilityProgression: SkillProgressionConfig
  readonly rosterMaterialBaseSkillExperience: number
  readonly candidateMaterialBaseSkillExperience: number
  readonly rosterMaterialLifetimeFusionExperienceRecoveryRatio: number
  readonly baseNewSkillDiscoveryChance: number
  readonly additionalNewSkillDiscoveryChancePerExtraMaterial: number
  readonly maximumNewSkillDiscoveryChance: number
}

export const FUSION_CONFIG = {
  activeSkillProgression: {
    maximumLevel: 8,
    experienceRequiredByLevel: [
      100,
      140,
      190,
      250,
      320,
      400,
      500,
    ],
  },
  passiveAbilityProgression: {
    maximumLevel: PASSIVE_ABILITY_MAX_LEVEL,
    experienceRequiredByLevel: [
      100,
      160,
      300,
      480,
    ],
  },
  rosterMaterialBaseSkillExperience: 120,
  candidateMaterialBaseSkillExperience: 100,
  rosterMaterialLifetimeFusionExperienceRecoveryRatio: 0.5,
  baseNewSkillDiscoveryChance: 0.05,
  additionalNewSkillDiscoveryChancePerExtraMaterial: 0.01,
  maximumNewSkillDiscoveryChance: 0.2,
} as const satisfies FusionConfig
