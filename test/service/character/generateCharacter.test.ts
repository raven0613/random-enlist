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
  CHARACTER_ALLOCATABLE_STATS,
  PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
} from '../../../src/configs/character/characterStats.ts'
import {
  CHARACTER_RARITIES,
  CHARACTER_RARITY_SYSTEM_CONFIG,
} from '../../../src/configs/character/characterRarities.ts'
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
import {
  calculateCharacterStatInvestment,
} from '../../../src/service/character/stats/characterStatAllocation.ts'
import {
  calculateRarityStatBudget,
} from '../../../src/service/character/stats/calculateRarityStatBudget.ts'
import type {
  RandomSource,
} from '../../../src/service/character/characterTypes.ts'

function createSeededRandomSource(seed: number): RandomSource {
  let state = seed

  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 0x1_0000_0000
  }
}

function createConstantRandomSource(value: number): RandomSource {
  return () => value
}

test('generates the same candidate from the same controlled inputs', () => {
  const firstCandidate = generateCharacter({
    characterIdFactory: () => 'candidate-fixed',
    config: CHARACTER_GENERATION_CONFIG,
    randomSource: createSeededRandomSource(12345),
  })
  const secondCandidate = generateCharacter({
    characterIdFactory: () => 'candidate-fixed',
    config: CHARACTER_GENERATION_CONFIG,
    randomSource: createSeededRandomSource(12345),
  })

  assert.deepEqual(firstCandidate, secondCandidate)
})

test('selects the first configured rarity and content at random value zero', () => {
  const candidate = generateCharacter({
    characterIdFactory: () => 'candidate-minimum',
    config: CHARACTER_GENERATION_CONFIG,
    randomSource: createConstantRandomSource(0),
  })

  assert.equal(candidate.id, 'candidate-minimum')
  assert.equal(candidate.name, CHARACTER_NAMES[0])
  assert.equal(candidate.portraitId, CHARACTER_PORTRAITS[0]?.id)
  assert.equal(candidate.professionId, PROFESSIONS[0].id)
  assert.equal(candidate.rarity, CHARACTER_RARITIES[0].id)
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
  assert.equal(
    candidate.stats.movementSpeed,
    PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
  )
})

test('selects the last configured rarity and content below random value one', () => {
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
  assert.equal(candidate.rarity, CHARACTER_RARITIES.at(-1)?.id)
  assert.equal(candidate.basicAttackId, BASIC_ATTACKS.at(-1)?.id)
  assert.equal(candidate.activeSkillId, ACTIVE_SKILLS.at(-1)?.id)
  assert.equal(candidate.passiveAbilityId, PASSIVE_ABILITIES.at(-1)?.id)
  assert.equal(
    candidate.stats.movementSpeed,
    PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
  )
})

test('spends the rarity budget while keeping stats on configured steps', () => {
  const candidate = generateCharacter({
    characterIdFactory: () => 'candidate-ranged',
    config: CHARACTER_GENERATION_CONFIG,
    randomSource: createConstantRandomSource(0.43),
  })

  const rarity = CHARACTER_RARITIES.find(
    ({ id }) => id === candidate.rarity,
  )

  assert.ok(rarity)

  const investment = calculateCharacterStatInvestment(
    candidate.stats,
    CHARACTER_ALLOCATABLE_STATS,
  )

  assert.equal(
    investment.total,
    calculateRarityStatBudget(
      rarity,
      CHARACTER_RARITY_SYSTEM_CONFIG,
    ),
  )

  for (const statName of Object.keys(CHARACTER_ALLOCATABLE_STATS)) {
    const typedStatName =
      statName as keyof typeof CHARACTER_ALLOCATABLE_STATS
    const statConfig = CHARACTER_ALLOCATABLE_STATS[typedStatName]
    const statValue = candidate.stats[typedStatName]
    const stepCount =
      (statValue - statConfig.base) / statConfig.step

    assert.ok(statValue >= statConfig.base)
    assert.ok(statValue <= statConfig.max)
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
    /Cannot generate character rarity: random source returned 1/,
  )
})
