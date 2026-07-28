import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CHARACTER_GENERATION_CONFIG,
} from '../../../src/configs/character/characterGenerationConfig.ts'
import {
  RECRUITMENT_CONFIG,
} from '../../../src/configs/recruitment/recruitmentConfig.ts'
import type {
  RosterCharacter,
} from '../../../src/service/character/characterTypes.ts'
import {
  calculateRecruitmentCost,
} from '../../../src/service/recruitment/calculateRecruitmentCost.ts'
import {
  generateRecruitmentBatch,
} from '../../../src/service/recruitment/generateRecruitmentBatch.ts'
import {
  resolveReplacement,
  resolveRecruitment,
} from '../../../src/service/recruitment/resolveRecruitment.ts'

function createSequentialIdFactory(): () => string {
  let nextIdentifier = 1

  return () => {
    const identifier = `candidate-${nextIdentifier}`
    nextIdentifier += 1
    return identifier
  }
}

test('calculates recruitment cost from the purchased batch count', () => {
  const firstCost = calculateRecruitmentCost(RECRUITMENT_CONFIG, 0)
  const nextCost = calculateRecruitmentCost(RECRUITMENT_CONFIG, 1)

  assert.equal(firstCost, RECRUITMENT_CONFIG.firstBatchCost)
  assert.equal(
    nextCost,
    RECRUITMENT_CONFIG.firstBatchCost
      + RECRUITMENT_CONFIG.costIncreasePerBatch,
  )
})

test('rejects an invalid purchased batch count with context', () => {
  assert.throws(
    () => calculateRecruitmentCost(RECRUITMENT_CONFIG, -1),
    /Cannot calculate recruitment cost: purchased batch count must be a non-negative integer/,
  )
})

test('generates one configured batch of independently identified candidates', () => {
  const batch = generateRecruitmentBatch({
    characterGenerationConfig: CHARACTER_GENERATION_CONFIG,
    recruitmentConfig: RECRUITMENT_CONFIG,
    randomSource: () => 0,
    characterIdFactory: createSequentialIdFactory(),
  })

  assert.equal(
    batch.candidates.length,
    RECRUITMENT_CONFIG.candidatesPerBatch,
  )
  assert.equal(
    new Set(batch.candidates.map(({ id }) => id)).size,
    batch.candidates.length,
  )
})

test('recruits only the selected candidate into an available roster slot', () => {
  const batch = generateRecruitmentBatch({
    characterGenerationConfig: CHARACTER_GENERATION_CONFIG,
    recruitmentConfig: RECRUITMENT_CONFIG,
    randomSource: () => 0,
    characterIdFactory: createSequentialIdFactory(),
  })
  const selectedCandidate = batch.candidates[1]

  assert.ok(selectedCandidate)

  const result = resolveRecruitment({
    batch,
    candidateId: selectedCandidate.id,
    recruitedAtRoundSeconds: 12,
    roster: [],
    rosterCapacity: RECRUITMENT_CONFIG.initialRosterCapacity,
  })

  assert.equal(result.ok, true)

  if (!result.ok) {
    return
  }

  assert.equal(result.roster.length, 1)
  assert.equal(result.roster[0]?.id, selectedCandidate.id)
  assert.equal(result.roster[0]?.rarity, selectedCandidate.rarity)
  assert.deepEqual(result.roster[0]?.stats, selectedCandidate.stats)
  assert.equal(result.roster[0]?.status, 'idle')
  assert.equal(result.roster[0]?.recruitedAtRoundSeconds, 12)
  assert.equal(result.roster[0]?.idleSinceRoundSeconds, 12)
})

test('keeps the roster unchanged when the candidate is not in the batch', () => {
  const batch = generateRecruitmentBatch({
    characterGenerationConfig: CHARACTER_GENERATION_CONFIG,
    recruitmentConfig: RECRUITMENT_CONFIG,
    randomSource: () => 0,
    characterIdFactory: createSequentialIdFactory(),
  })
  const roster = []
  const result = resolveRecruitment({
    batch,
    candidateId: 'missing-candidate',
    recruitedAtRoundSeconds: 0,
    roster,
    rosterCapacity: RECRUITMENT_CONFIG.initialRosterCapacity,
  })

  assert.deepEqual(result, {
    ok: false,
    reason: 'candidate_not_found',
  })
  assert.deepEqual(roster, [])
})

test('does not add a candidate beyond the configured roster capacity', () => {
  const batch = generateRecruitmentBatch({
    characterGenerationConfig: CHARACTER_GENERATION_CONFIG,
    recruitmentConfig: RECRUITMENT_CONFIG,
    randomSource: () => 0,
    characterIdFactory: createSequentialIdFactory(),
  })
  const selectedCandidate = batch.candidates[0]

  assert.ok(selectedCandidate)

  const firstRecruitment = resolveRecruitment({
    batch,
    candidateId: selectedCandidate.id,
    recruitedAtRoundSeconds: 0,
    roster: [],
    rosterCapacity: 1,
  })

  assert.equal(firstRecruitment.ok, true)

  if (!firstRecruitment.ok) {
    return
  }

  const fullRosterResult = resolveRecruitment({
    batch,
    candidateId: selectedCandidate.id,
    recruitedAtRoundSeconds: 0,
    roster: firstRecruitment.roster,
    rosterCapacity: 1,
  })

  assert.deepEqual(fullRosterResult, {
    ok: false,
    reason: 'roster_full',
  })
})

test('replaces only the confirmed roster character and keeps the roster size', () => {
  const firstBatch = generateRecruitmentBatch({
    characterGenerationConfig: CHARACTER_GENERATION_CONFIG,
    recruitmentConfig: RECRUITMENT_CONFIG,
    randomSource: () => 0,
    characterIdFactory: createSequentialIdFactory(),
  })
  const firstCandidate = firstBatch.candidates[0]

  assert.ok(firstCandidate)

  const firstRecruitment = resolveRecruitment({
    batch: firstBatch,
    candidateId: firstCandidate.id,
    recruitedAtRoundSeconds: 0,
    roster: [],
    rosterCapacity: RECRUITMENT_CONFIG.initialRosterCapacity,
  })

  assert.equal(firstRecruitment.ok, true)

  if (!firstRecruitment.ok) {
    return
  }

  const replacementBatch = generateRecruitmentBatch({
    characterGenerationConfig: CHARACTER_GENERATION_CONFIG,
    recruitmentConfig: RECRUITMENT_CONFIG,
    randomSource: () => 1 - Number.EPSILON,
    characterIdFactory: createSequentialIdFactory(),
  })
  const replacementCandidate = replacementBatch.candidates[1]

  assert.ok(replacementCandidate)

  const result = resolveReplacement({
    batch: replacementBatch,
    candidateId: replacementCandidate.id,
    replacedCharacterId: firstCandidate.id,
    recruitedAtRoundSeconds: RECRUITMENT_CONFIG.idleBeforeWorkSeconds,
    roster: firstRecruitment.roster,
  })

  assert.equal(result.ok, true)

  if (!result.ok) {
    return
  }

  assert.equal(result.roster.length, firstRecruitment.roster.length)
  assert.equal(result.roster[0]?.id, replacementCandidate.id)
  assert.equal(
    result.roster[0]?.rarity,
    replacementCandidate.rarity,
  )
  assert.deepEqual(
    result.roster[0]?.stats,
    replacementCandidate.stats,
  )
  assert.equal(result.roster[0]?.status, 'idle')
  assert.equal(
    result.roster[0]?.recruitedAtRoundSeconds,
    RECRUITMENT_CONFIG.idleBeforeWorkSeconds,
  )
  assert.ok(
    result.roster.every(({ id }) => id !== firstCandidate.id),
  )
})

test('keeps the roster unchanged when the replacement target is invalid', () => {
  const batch = generateRecruitmentBatch({
    characterGenerationConfig: CHARACTER_GENERATION_CONFIG,
    recruitmentConfig: RECRUITMENT_CONFIG,
    randomSource: () => 0,
    characterIdFactory: createSequentialIdFactory(),
  })
  const selectedCandidate = batch.candidates[0]

  assert.ok(selectedCandidate)

  const roster: readonly RosterCharacter[] = []
  const result = resolveReplacement({
    batch,
    candidateId: selectedCandidate.id,
    replacedCharacterId: 'missing-roster-character',
    recruitedAtRoundSeconds: 0,
    roster,
  })

  assert.deepEqual(result, {
    ok: false,
    reason: 'roster_character_not_found',
  })
  assert.deepEqual(roster, [])
})
