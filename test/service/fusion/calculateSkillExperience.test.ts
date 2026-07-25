import assert from 'node:assert/strict'
import test from 'node:test'
import {
  FUSION_CONFIG,
} from '../../../src/configs/fusion/fusionConfig.ts'
import {
  calculateSkillExperience,
  getExperienceRequiredForNextLevel,
} from '../../../src/service/fusion/calculateSkillExperience.ts'

const ACTIVE_PROGRESSION =
  FUSION_CONFIG.activeSkillProgression
const PASSIVE_PROGRESSION =
  FUSION_CONFIG.passiveAbilityProgression

test('keeps partial experience within the current skill level', () => {
  const firstRequirement =
    ACTIVE_PROGRESSION.experienceRequiredByLevel[0]
  assert.ok(firstRequirement !== undefined)

  const addedExperience = Math.max(
    0,
    Math.floor(firstRequirement / 2),
  )
  const result = calculateSkillExperience({
    addedExperience,
    currentProgress: {
      level: 1,
      experience: 0,
    },
    progression: ACTIVE_PROGRESSION,
  })

  assert.deepEqual(result, {
    progress: {
      level: 1,
      experience: addedExperience,
    },
    levelsGained: 0,
    discardedExperience: 0,
  })
})

test('carries excess experience through multiple skill levels', () => {
  const firstRequirement =
    ACTIVE_PROGRESSION.experienceRequiredByLevel[0]
  const secondRequirement =
    ACTIVE_PROGRESSION.experienceRequiredByLevel[1]
  assert.ok(firstRequirement !== undefined)
  assert.ok(secondRequirement !== undefined)

  const remainingExperience = 1
  const result = calculateSkillExperience({
    addedExperience:
      firstRequirement + secondRequirement + remainingExperience,
    currentProgress: {
      level: 1,
      experience: 0,
    },
    progression: ACTIVE_PROGRESSION,
  })

  assert.deepEqual(result, {
    progress: {
      level: 3,
      experience: remainingExperience,
    },
    levelsGained: 2,
    discardedExperience: 0,
  })
})

test('discards experience beyond the configured active skill cap', () => {
  const totalExperienceToMaximum =
    ACTIVE_PROGRESSION.experienceRequiredByLevel.reduce(
      (total, requirement) => total + requirement,
      0,
    )
  const extraExperience = 7
  const result = calculateSkillExperience({
    addedExperience: totalExperienceToMaximum + extraExperience,
    currentProgress: {
      level: 1,
      experience: 0,
    },
    progression: ACTIVE_PROGRESSION,
  })

  assert.deepEqual(result, {
    progress: {
      level: ACTIVE_PROGRESSION.maximumLevel,
      experience: 0,
    },
    levelsGained: ACTIVE_PROGRESSION.maximumLevel - 1,
    discardedExperience: extraExperience,
  })
})

test('uses the passive progression independently from active skills', () => {
  const totalExperienceToMaximum =
    PASSIVE_PROGRESSION.experienceRequiredByLevel.reduce(
      (total, requirement) => total + requirement,
      0,
    )
  const result = calculateSkillExperience({
    addedExperience: totalExperienceToMaximum,
    currentProgress: {
      level: 1,
      experience: 0,
    },
    progression: PASSIVE_PROGRESSION,
  })

  assert.deepEqual(result, {
    progress: {
      level: PASSIVE_PROGRESSION.maximumLevel,
      experience: 0,
    },
    levelsGained: PASSIVE_PROGRESSION.maximumLevel - 1,
    discardedExperience: 0,
  })
})

test('rejects progress with experience beyond its current requirement', () => {
  const firstRequirement =
    ACTIVE_PROGRESSION.experienceRequiredByLevel[0]
  assert.ok(firstRequirement !== undefined)

  assert.throws(
    () => calculateSkillExperience({
      addedExperience: 0,
      currentProgress: {
        level: 1,
        experience: firstRequirement,
      },
      progression: ACTIVE_PROGRESSION,
    }),
    /Cannot calculate skill experience: current experience must be lower than the level requirement/,
  )
})

test('rejects adding experience to a maximum-level skill', () => {
  assert.throws(
    () => calculateSkillExperience({
      addedExperience: 1,
      currentProgress: {
        level: ACTIVE_PROGRESSION.maximumLevel,
        experience: 0,
      },
      progression: ACTIVE_PROGRESSION,
    }),
    /Cannot calculate skill experience: maximum-level skills cannot gain experience/,
  )
})

test('returns no next-level requirement for a maximum-level skill', () => {
  assert.equal(
    getExperienceRequiredForNextLevel(
      {
        level: PASSIVE_PROGRESSION.maximumLevel,
        experience: 0,
      },
      PASSIVE_PROGRESSION,
    ),
    null,
  )
})

test('rejects a progression with a missing level requirement', () => {
  assert.throws(
    () => calculateSkillExperience({
      addedExperience: 0,
      currentProgress: {
        level: 1,
        experience: 0,
      },
      progression: {
        ...ACTIVE_PROGRESSION,
        experienceRequiredByLevel:
          ACTIVE_PROGRESSION.experienceRequiredByLevel.slice(1),
      },
    }),
    /experience requirement count must equal maximum level minus one/,
  )
})

test('rejects negative added experience', () => {
  assert.throws(
    () => calculateSkillExperience({
      addedExperience: -1,
      currentProgress: {
        level: 1,
        experience: 0,
      },
      progression: ACTIVE_PROGRESSION,
    }),
    /added experience must be a finite non-negative number/,
  )
})
