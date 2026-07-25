import type {
  SkillProgressionConfig,
} from '../../configs/fusion/fusionConfig.ts'
import type {
  SkillProgress,
} from '../character/characterTypes.ts'

interface CalculateSkillExperienceOptions {
  readonly addedExperience: number
  readonly currentProgress: SkillProgress
  readonly progression: SkillProgressionConfig
}

export interface SkillExperienceCalculation {
  readonly progress: SkillProgress
  readonly levelsGained: number
  readonly discardedExperience: number
}

function validateProgression(
  progression: SkillProgressionConfig,
): void {
  if (
    !Number.isInteger(progression.maximumLevel)
    || progression.maximumLevel < 1
  ) {
    throw new Error(
      'Cannot calculate skill experience: maximum level must be a positive integer',
    )
  }

  if (
    progression.experienceRequiredByLevel.length
    !== progression.maximumLevel - 1
  ) {
    throw new Error(
      'Cannot calculate skill experience: experience requirement count must equal maximum level minus one',
    )
  }

  let previousRequirement = 0

  for (
    let requirementIndex = 0;
    requirementIndex < progression.experienceRequiredByLevel.length;
    requirementIndex += 1
  ) {
    const requirement =
      progression.experienceRequiredByLevel[requirementIndex]

    if (
      requirement === undefined
      || !Number.isFinite(requirement)
      || requirement <= 0
    ) {
      throw new Error(
        `Cannot calculate skill experience: experience requirement at index ${requirementIndex} must be a finite positive number`,
      )
    }

    if (requirement < previousRequirement) {
      throw new Error(
        `Cannot calculate skill experience: experience requirement at index ${requirementIndex} must not be lower than the previous requirement`,
      )
    }

    previousRequirement = requirement
  }
}

function validateProgress(
  progress: SkillProgress,
  progression: SkillProgressionConfig,
): void {
  if (
    !Number.isInteger(progress.level)
    || progress.level < 1
    || progress.level > progression.maximumLevel
  ) {
    throw new Error(
      'Cannot calculate skill experience: current level is outside the configured progression',
    )
  }

  if (
    !Number.isFinite(progress.experience)
    || progress.experience < 0
  ) {
    throw new Error(
      'Cannot calculate skill experience: current experience must be a finite non-negative number',
    )
  }

  if (progress.level === progression.maximumLevel) {
    if (progress.experience !== 0) {
      throw new Error(
        'Cannot calculate skill experience: maximum-level skills must store zero experience',
      )
    }

    return
  }

  const currentRequirement =
    progression.experienceRequiredByLevel[progress.level - 1]

  if (currentRequirement === undefined) {
    throw new Error(
      `Cannot calculate skill experience: missing requirement for level ${progress.level}`,
    )
  }

  if (progress.experience >= currentRequirement) {
    throw new Error(
      'Cannot calculate skill experience: current experience must be lower than the level requirement',
    )
  }
}

export function getExperienceRequiredForNextLevel(
  progress: SkillProgress,
  progression: SkillProgressionConfig,
): number | null {
  validateProgression(progression)
  validateProgress(progress, progression)

  if (progress.level === progression.maximumLevel) {
    return null
  }

  const requirement =
    progression.experienceRequiredByLevel[progress.level - 1]

  if (requirement === undefined) {
    throw new Error(
      `Cannot calculate skill experience: missing requirement for level ${progress.level}`,
    )
  }

  return requirement
}

export function calculateSkillExperience({
  addedExperience,
  currentProgress,
  progression,
}: CalculateSkillExperienceOptions): SkillExperienceCalculation {
  validateProgression(progression)
  validateProgress(currentProgress, progression)

  if (
    !Number.isFinite(addedExperience)
    || addedExperience < 0
  ) {
    throw new Error(
      'Cannot calculate skill experience: added experience must be a finite non-negative number',
    )
  }

  if (
    currentProgress.level === progression.maximumLevel
    && addedExperience > 0
  ) {
    throw new Error(
      'Cannot calculate skill experience: maximum-level skills cannot gain experience',
    )
  }

  let level = currentProgress.level
  let experience = currentProgress.experience + addedExperience
  let levelsGained = 0

  while (level < progression.maximumLevel) {
    const requirement =
      progression.experienceRequiredByLevel[level - 1]

    if (requirement === undefined) {
      throw new Error(
        `Cannot calculate skill experience: missing requirement for level ${level}`,
      )
    }

    if (experience < requirement) {
      break
    }

    experience -= requirement
    level += 1
    levelsGained += 1
  }

  const discardedExperience =
    level === progression.maximumLevel ? experience : 0

  return {
    progress: {
      level,
      experience:
        level === progression.maximumLevel ? 0 : experience,
    },
    levelsGained,
    discardedExperience,
  }
}
