import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ACTIVE_SKILLS,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  BASIC_ATTACKS,
} from '../../../src/configs/combat/basicAttacks.ts'
import {
  PASSIVE_ABILITIES,
} from '../../../src/configs/combat/passiveAbilities.ts'
import {
  CHARACTER_GENERATION_CONFIG,
} from '../../../src/configs/character/characterGenerationConfig.ts'
import {
  CHARACTER_NAMES,
} from '../../../src/configs/character/characterNames.ts'
import {
  CHARACTER_STAT_RANGES,
} from '../../../src/configs/character/characterStats.ts'
import {
  PROFESSIONS,
} from '../../../src/configs/character/professions.ts'
import {
  CHARACTER_PORTRAITS,
} from '../../../src/configs/character/characterPortraits.ts'
import {
  FUSION_CONFIG,
} from '../../../src/configs/fusion/fusionConfig.ts'
import {
  generateCharacter,
} from '../../../src/service/character/generateCharacter.ts'
import type {
  RandomSource,
} from '../../../src/service/character/characterTypes.ts'

function createSequenceRandomSource(values: readonly number[]): RandomSource {
  let currentIndex = 0

  return () => {
    const value = values[currentIndex]

    if (value === undefined) {
      throw new Error(`Test random sequence exhausted at index ${currentIndex}`)
    }

    currentIndex += 1
    return value
  }
}

function createConstantRandomSource(value: number): RandomSource {
  return () => value
}

test('generates the same candidate from the same controlled inputs', () => {
  const randomValues = [
    0.12,
    0.24,
    0.36,
    0.48,
    0.6,
    0.72,
    0.84,
    0.16,
    0.28,
    0.4,
    0.52,
  ] as const

  const firstCandidate = generateCharacter({
    characterIdFactory: () => 'candidate-fixed',
    config: CHARACTER_GENERATION_CONFIG,
    randomSource: createSequenceRandomSource(randomValues),
  })
  const secondCandidate = generateCharacter({
    characterIdFactory: () => 'candidate-fixed',
    config: CHARACTER_GENERATION_CONFIG,
    randomSource: createSequenceRandomSource(randomValues),
  })

  assert.deepEqual(firstCandidate, secondCandidate)
})

test('selects the first configured content and minimum stats at random value zero', () => {
  const candidate = generateCharacter({
    characterIdFactory: () => 'candidate-minimum',
    config: CHARACTER_GENERATION_CONFIG,
    randomSource: createConstantRandomSource(0),
  })

  assert.equal(candidate.id, 'candidate-minimum')
  assert.equal(candidate.name, CHARACTER_NAMES[0])
  assert.equal(candidate.portraitId, CHARACTER_PORTRAITS[0]?.id)
  assert.equal(candidate.professionId, PROFESSIONS[0].id)
  assert.equal(candidate.basicAttackId, BASIC_ATTACKS[0].id)
  assert.equal(candidate.activeSkillId, ACTIVE_SKILLS[0].id)
  assert.equal(candidate.passiveAbilityId, PASSIVE_ABILITIES[0].id)
  assert.deepEqual(candidate.activeSkillProgress, {
    level: 1,
    experience: 0,
    branch: null,
  })
  assert.deepEqual(candidate.passiveAbilityProgress, {
    level: 1,
    experience: 0,
  })
  assert.equal(candidate.lifetimeFusionExperienceReceived, 0)
  assert.ok(
    candidate.activeSkillProgress.level
    < FUSION_CONFIG.activeSkillProgression.maximumLevel,
  )
  assert.ok(
    candidate.passiveAbilityProgress.level
    < FUSION_CONFIG.passiveAbilityProgression.maximumLevel,
  )
  assert.equal(candidate.status, 'candidate')
  assert.equal(candidate.recruitedAtRoundSeconds, null)
  assert.equal(candidate.idleSinceRoundSeconds, null)
  assert.deepEqual(candidate.stats, {
    health: CHARACTER_STAT_RANGES.health.min,
    attack: CHARACTER_STAT_RANGES.attack.min,
    defense: CHARACTER_STAT_RANGES.defense.min,
    attacksPerSecond: CHARACTER_STAT_RANGES.attacksPerSecond.min,
    movementSpeed: CHARACTER_STAT_RANGES.movementSpeed.min,
  })
})

test('selects the last configured content and maximum stats below random value one', () => {
  const highestRandomValue = 1 - Number.EPSILON
  const candidate = generateCharacter({
    characterIdFactory: () => 'candidate-maximum',
    config: CHARACTER_GENERATION_CONFIG,
    randomSource: createConstantRandomSource(highestRandomValue),
  })

  assert.equal(candidate.name, CHARACTER_NAMES.at(-1))
  assert.equal(
    candidate.portraitId,
    CHARACTER_PORTRAITS.at(-1)?.id,
  )
  assert.equal(candidate.professionId, PROFESSIONS.at(-1)?.id)
  assert.equal(candidate.basicAttackId, BASIC_ATTACKS.at(-1)?.id)
  assert.equal(candidate.activeSkillId, ACTIVE_SKILLS.at(-1)?.id)
  assert.equal(candidate.passiveAbilityId, PASSIVE_ABILITIES.at(-1)?.id)
  assert.deepEqual(candidate.stats, {
    health: CHARACTER_STAT_RANGES.health.max,
    attack: CHARACTER_STAT_RANGES.attack.max,
    defense: CHARACTER_STAT_RANGES.defense.max,
    attacksPerSecond: CHARACTER_STAT_RANGES.attacksPerSecond.max,
    movementSpeed: CHARACTER_STAT_RANGES.movementSpeed.max,
  })
})

test('keeps every generated stat within its configured range and step', () => {
  const candidate = generateCharacter({
    characterIdFactory: () => 'candidate-ranged',
    config: CHARACTER_GENERATION_CONFIG,
    randomSource: createConstantRandomSource(0.43),
  })

  for (const statName of Object.keys(CHARACTER_STAT_RANGES)) {
    const typedStatName = statName as keyof typeof CHARACTER_STAT_RANGES
    const range = CHARACTER_STAT_RANGES[typedStatName]
    const statValue = candidate.stats[typedStatName]
    const stepCount = (statValue - range.min) / range.step

    assert.ok(statValue >= range.min)
    assert.ok(statValue <= range.max)
    assert.ok(Math.abs(stepCount - Math.round(stepCount)) < Number.EPSILON * 10)
  }
})

test('requests a new identifier for every generated candidate', () => {
  let nextIdentifier = 1
  const characterIdFactory = () => {
    const characterId = `candidate-${nextIdentifier}`
    nextIdentifier += 1
    return characterId
  }

  const firstCandidate = generateCharacter({
    characterIdFactory,
    config: CHARACTER_GENERATION_CONFIG,
    randomSource: createConstantRandomSource(0),
  })
  const secondCandidate = generateCharacter({
    characterIdFactory,
    config: CHARACTER_GENERATION_CONFIG,
    randomSource: createConstantRandomSource(0),
  })

  assert.notEqual(firstCandidate.id, secondCandidate.id)
})

test('rejects an empty config pool with enough context to locate the problem', () => {
  assert.throws(
    () => generateCharacter({
      characterIdFactory: () => 'candidate-empty-pool',
      config: {
        ...CHARACTER_GENERATION_CONFIG,
        names: [],
      },
      randomSource: createConstantRandomSource(0),
    }),
    /Cannot generate character: name pool is empty/,
  )
})

test('rejects random values outside the supported range', () => {
  assert.throws(
    () => generateCharacter({
      characterIdFactory: () => 'candidate-invalid-random',
      config: CHARACTER_GENERATION_CONFIG,
      randomSource: createConstantRandomSource(1),
    }),
    /Cannot generate character name: random source returned 1/,
  )
})
