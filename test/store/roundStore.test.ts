import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CHARACTER_GENERATION_CONFIG,
} from '../../src/configs/character/characterGenerationConfig.ts'
import {
  PROFESSIONS,
} from '../../src/configs/character/professions.ts'
import {
  FORMATION_CONFIG,
} from '../../src/configs/combat/formationConfig.ts'
import {
  RECRUITMENT_CONFIG,
} from '../../src/configs/recruitment/recruitmentConfig.ts'
import {
  calculateTotalDuesPerSecond,
} from '../../src/service/economy/calculateDuesIncome.ts'
import {
  calculateRecruitmentCost,
} from '../../src/service/recruitment/calculateRecruitmentCost.ts'
import {
  createRoundStore,
} from '../../src/store/useRoundStore.ts'
import {
  createSequentialIdFactory,
  createTestRoundStore,
} from './roundStoreTestFactory.ts'

function createFullRosterRoundStore() {
  const batchCountNeeded =
    RECRUITMENT_CONFIG.initialRosterCapacity + 1
  const recruitmentConfig = {
    ...RECRUITMENT_CONFIG,
    initialMoney: Array.from(
      {
        length: batchCountNeeded,
      },
      (_, purchasedBatchCount) =>
        calculateRecruitmentCost(
          RECRUITMENT_CONFIG,
          purchasedBatchCount,
        ),
    ).reduce((total, cost) => total + cost, 0),
  }

  return createRoundStore({
    characterGenerationConfig: CHARACTER_GENERATION_CONFIG,
    formationConfig: FORMATION_CONFIG,
    recruitmentConfig,
    randomSource: () => 0,
    characterIdFactory: createSequentialIdFactory(),
  })
}

function fillRoster(
  store: ReturnType<typeof createFullRosterRoundStore>,
): void {
  while (
    store.getState().roster.length
    < store.getState().rosterCapacity
  ) {
    const openResult = store.getState().openRecruitment()
    const phase = store.getState().recruitmentPhase

    assert.deepEqual(openResult, {
      ok: true,
    })
    assert.equal(phase.status, 'choosing_candidate')

    if (phase.status !== 'choosing_candidate') {
      return
    }

    const candidate = phase.batch.candidates[0]
    assert.ok(candidate)
    assert.deepEqual(
      store.getState().selectCandidate(candidate.id),
      {
        ok: true,
      },
    )
  }
}

test('starts a round from recruitment config values', () => {
  const store = createTestRoundStore()
  const state = store.getState()

  assert.equal(state.money, RECRUITMENT_CONFIG.initialMoney)
  assert.equal(
    state.rosterCapacity,
    RECRUITMENT_CONFIG.initialRosterCapacity,
  )
  assert.equal(state.roster.length, 0)
  assert.equal(state.purchasedRecruitmentBatchCount, 0)
  assert.deepEqual(state.economyAudit, {
    initialMoney: RECRUITMENT_CONFIG.initialMoney,
    duesIncome: 0,
    stageRewardIncome: 0,
    recruitmentSpending: 0,
  })
  assert.equal(
    state.nextRecruitmentCost,
    calculateRecruitmentCost(RECRUITMENT_CONFIG, 0),
  )
  assert.deepEqual(state.recruitmentPhase, {
    status: 'closed',
  })
  assert.equal(state.isRecruitmentOverlayOpen, false)
})

test('pays once to open a batch and blocks another batch while it is pending', () => {
  const store = createTestRoundStore()
  const firstCost = store.getState().nextRecruitmentCost

  const firstResult = store.getState().openRecruitment()
  const stateAfterFirstRecruitment = store.getState()
  const secondResult = store.getState().openRecruitment()

  assert.deepEqual(firstResult, {
    ok: true,
  })
  assert.equal(
    stateAfterFirstRecruitment.money,
    RECRUITMENT_CONFIG.initialMoney - firstCost,
  )
  assert.equal(
    stateAfterFirstRecruitment.economyAudit.recruitmentSpending,
    firstCost,
  )
  assert.equal(stateAfterFirstRecruitment.purchasedRecruitmentBatchCount, 1)
  assert.equal(
    stateAfterFirstRecruitment.nextRecruitmentCost,
    calculateRecruitmentCost(RECRUITMENT_CONFIG, 1),
  )
  assert.equal(
    stateAfterFirstRecruitment.recruitmentPhase.status,
    'choosing_candidate',
  )
  assert.deepEqual(secondResult, {
    ok: false,
    reason: 'batch_pending',
  })
  assert.equal(store.getState().money, stateAfterFirstRecruitment.money)
})

test('closes and reopens the same paid candidate batch without changing round resources', () => {
  const store = createTestRoundStore()

  assert.deepEqual(store.getState().openRecruitment(), {
    ok: true,
  })
  const phase = store.getState().recruitmentPhase
  const money = store.getState().money
  const purchasedBatchCount =
    store.getState().purchasedRecruitmentBatchCount

  store.getState().closeRecruitmentOverlay()

  assert.equal(store.getState().isRecruitmentOverlayOpen, false)
  assert.equal(store.getState().recruitmentPhase, phase)
  assert.equal(store.getState().money, money)

  store.getState().openRecruitmentOverlay()

  assert.equal(store.getState().isRecruitmentOverlayOpen, true)
  assert.equal(store.getState().recruitmentPhase, phase)
  assert.equal(
    store.getState().purchasedRecruitmentBatchCount,
    purchasedBatchCount,
  )
})

test('does not change round state when money cannot cover recruitment', () => {
  const recruitmentConfig = {
    ...RECRUITMENT_CONFIG,
    initialMoney: Math.max(0, RECRUITMENT_CONFIG.firstBatchCost - 1),
  }
  const store = createRoundStore({
    characterGenerationConfig: CHARACTER_GENERATION_CONFIG,
    formationConfig: FORMATION_CONFIG,
    recruitmentConfig,
    randomSource: () => 0,
    characterIdFactory: createSequentialIdFactory(),
  })
  const initialState = store.getState()

  const result = initialState.openRecruitment()

  assert.deepEqual(result, {
    ok: false,
    reason: 'insufficient_funds',
  })
  assert.equal(store.getState().money, initialState.money)
  assert.equal(store.getState().purchasedRecruitmentBatchCount, 0)
  assert.deepEqual(store.getState().recruitmentPhase, {
    status: 'closed',
  })
})

test('adds the selected candidate and discards the rest of the batch', () => {
  const store = createTestRoundStore()

  store.getState().openRecruitment()

  const recruitmentPhase = store.getState().recruitmentPhase
  assert.equal(recruitmentPhase.status, 'choosing_candidate')

  if (recruitmentPhase.status !== 'choosing_candidate') {
    return
  }

  const selectedCandidate = recruitmentPhase.batch.candidates[1]
  assert.ok(selectedCandidate)

  const result = store.getState().selectCandidate(selectedCandidate.id)
  const completedState = store.getState()

  assert.deepEqual(result, {
    ok: true,
  })
  assert.equal(completedState.roster.length, 1)
  assert.equal(completedState.roster[0]?.id, selectedCandidate.id)
  assert.equal(completedState.roster[0]?.status, 'idle')
  assert.deepEqual(completedState.recruitmentPhase, {
    status: 'closed',
  })
})

test('keeps the pending batch when candidate selection is invalid', () => {
  const store = createTestRoundStore()

  store.getState().openRecruitment()
  const pendingPhase = store.getState().recruitmentPhase

  const result = store.getState().selectCandidate('missing-candidate')

  assert.deepEqual(result, {
    ok: false,
    reason: 'candidate_not_found',
  })
  assert.equal(store.getState().recruitmentPhase, pendingPhase)
  assert.equal(store.getState().roster.length, 0)
})

test('keeps the roster intact until a full-roster replacement is confirmed', () => {
  const store = createFullRosterRoundStore()
  fillRoster(store)

  const rosterBeforeReplacement = store.getState().roster
  const secondOpenResult = store.getState().openRecruitment()
  const secondPhase = store.getState().recruitmentPhase

  assert.deepEqual(secondOpenResult, {
    ok: true,
  })
  assert.equal(secondPhase.status, 'choosing_candidate')

  if (secondPhase.status !== 'choosing_candidate') {
    return
  }

  const replacementCandidate = secondPhase.batch.candidates[0]
  assert.ok(replacementCandidate)

  const selectionResult = store
    .getState()
    .selectCandidate(replacementCandidate.id)

  assert.deepEqual(selectionResult, {
    ok: true,
  })
  assert.equal(
    store.getState().recruitmentPhase.status,
    'choosing_replacement',
  )
  assert.equal(store.getState().roster, rosterBeforeReplacement)
})

test('returns from replacement to the same candidate batch without changing the roster', () => {
  const store = createFullRosterRoundStore()
  fillRoster(store)
  const rosterBeforeReplacement = store.getState().roster

  store.getState().openRecruitment()
  const moneyAfterRecruitment = store.getState().money
  const candidatePhase = store.getState().recruitmentPhase
  assert.equal(candidatePhase.status, 'choosing_candidate')

  if (candidatePhase.status !== 'choosing_candidate') {
    return
  }

  const selectedCandidate = candidatePhase.batch.candidates[1]
  assert.ok(selectedCandidate)
  store.getState().selectCandidate(selectedCandidate.id)

  const result = store.getState().returnToCandidateSelection()
  const returnedPhase = store.getState().recruitmentPhase

  assert.deepEqual(result, {
    ok: true,
  })
  assert.equal(returnedPhase.status, 'choosing_candidate')

  if (returnedPhase.status !== 'choosing_candidate') {
    return
  }

  assert.equal(returnedPhase.batch, candidatePhase.batch)
  assert.equal(store.getState().roster, rosterBeforeReplacement)
  assert.equal(store.getState().money, moneyAfterRecruitment)
  assert.ok(
    returnedPhase.batch.candidates.some(
      ({ id }) => id === selectedCandidate.id,
    ),
  )
})

test('confirms a replacement without refund or fusion income', () => {
  const store = createFullRosterRoundStore()
  fillRoster(store)
  const replacedCharacter = store.getState().roster[0]
  assert.ok(replacedCharacter)

  store.getState().openRecruitment()
  const secondPhase = store.getState().recruitmentPhase
  assert.equal(secondPhase.status, 'choosing_candidate')

  if (secondPhase.status !== 'choosing_candidate') {
    return
  }

  const replacementCandidate = secondPhase.batch.candidates[0]
  assert.ok(replacementCandidate)
  store.getState().selectCandidate(replacementCandidate.id)

  const moneyBeforeConfirmation = store.getState().money
  const result = store
    .getState()
    .confirmReplacement(replacedCharacter.id)
  const completedState = store.getState()

  assert.deepEqual(result, {
    ok: true,
  })
  assert.equal(completedState.money, moneyBeforeConfirmation)
  assert.equal(
    completedState.roster.length,
    RECRUITMENT_CONFIG.initialRosterCapacity,
  )
  assert.ok(
    completedState.roster.some(
      ({ id }) => id === replacementCandidate.id,
    ),
  )
  assert.ok(
    completedState.roster.every(
      ({ id }) => id !== replacedCharacter.id,
    ),
  )
  assert.deepEqual(completedState.recruitmentPhase, {
    status: 'closed',
  })
})

test('settles dues and advances an idle character using game time', () => {
  const store = createTestRoundStore()

  store.getState().openRecruitment()
  const phase = store.getState().recruitmentPhase
  assert.equal(phase.status, 'choosing_candidate')

  if (phase.status !== 'choosing_candidate') {
    return
  }

  const candidate = phase.batch.candidates[0]
  assert.ok(candidate)
  store.getState().selectCandidate(candidate.id)

  const moneyBeforeSettlement = store.getState().money
  const duesPerSecond = calculateTotalDuesPerSecond(
    store.getState().roster,
    PROFESSIONS,
  )

  store
    .getState()
    .advanceRoundTime(RECRUITMENT_CONFIG.idleBeforeWorkSeconds)

  const settledState = store.getState()

  assert.equal(
    settledState.money,
    moneyBeforeSettlement
      + duesPerSecond * RECRUITMENT_CONFIG.idleBeforeWorkSeconds,
  )
  assert.equal(
    settledState.economyAudit.duesIncome,
    duesPerSecond * RECRUITMENT_CONFIG.idleBeforeWorkSeconds,
  )
  assert.equal(
    settledState.roundElapsedSeconds,
    RECRUITMENT_CONFIG.idleBeforeWorkSeconds,
  )
  assert.equal(settledState.roster[0]?.status, 'working')
})

test('continues the core loop after a full-roster replacement', () => {
  const store = createFullRosterRoundStore()
  fillRoster(store)
  const replacedCharacter = store.getState().roster[0]

  assert.ok(replacedCharacter)
  assert.deepEqual(store.getState().openRecruitment(), {
    ok: true,
  })

  const replacementBatchPhase = store.getState().recruitmentPhase
  assert.equal(replacementBatchPhase.status, 'choosing_candidate')

  if (replacementBatchPhase.status !== 'choosing_candidate') {
    return
  }

  const replacementCandidate =
    replacementBatchPhase.batch.candidates[0]
  assert.ok(replacementCandidate)
  assert.deepEqual(
    store.getState().selectCandidate(replacementCandidate.id),
    {
      ok: true,
    },
  )
  assert.deepEqual(
    store.getState().confirmReplacement(replacedCharacter.id),
    {
      ok: true,
    },
  )

  const nextRecruitmentCost = store.getState().nextRecruitmentCost
  const duesPerSecond = calculateTotalDuesPerSecond(
    store.getState().roster,
    PROFESSIONS,
  )
  const purchasedBatchCountBeforeNextRecruitment =
    store.getState().purchasedRecruitmentBatchCount

  store
    .getState()
    .advanceRoundTime(nextRecruitmentCost / duesPerSecond)

  assert.deepEqual(store.getState().openRecruitment(), {
    ok: true,
  })
  assert.equal(
    store.getState().purchasedRecruitmentBatchCount,
    purchasedBatchCountBeforeNextRecruitment + 1,
  )
  assert.equal(
    store.getState().recruitmentPhase.status,
    'choosing_candidate',
  )
})
