import assert from 'node:assert/strict'
import test from 'node:test'
import {
  FUSION_CONFIG,
} from '../../src/configs/fusion/fusionConfig.ts'
import {
  createRosterCharacter,
} from '../fixtures/createRosterCharacter.ts'
import {
  createTestRoundStore,
} from './roundStoreTestFactory.ts'

function openCandidateBatch(
  store: ReturnType<typeof createTestRoundStore>,
) {
  assert.deepEqual(store.getState().openRecruitment(), {
    ok: true,
  })
  const phase = store.getState().recruitmentPhase
  assert.equal(phase.status, 'choosing_candidate')

  if (phase.status !== 'choosing_candidate') {
    throw new Error('Expected a candidate batch for fusion test')
  }

  return phase.batch
}

test('opens fusion from a candidate without consuming the recruitment batch', () => {
  const store = createTestRoundStore()
  const mainCharacter = createRosterCharacter('main')
  store.setState({
    roster: [mainCharacter],
  })
  const batch = openCandidateBatch(store)
  const candidate = batch.candidates[0]
  assert.ok(candidate)

  assert.deepEqual(
    store.getState().openFusionWithCandidate(candidate.id),
    {
      ok: true,
    },
  )
  assert.deepEqual(store.getState().fusionPhase, {
    status: 'configuring',
    selection: {
      candidateMaterialId: candidate.id,
      mainCharacterId: null,
      rosterMaterialCharacterIds: [],
      targetSkillType: null,
    },
  })
  assert.equal(
    store.getState().recruitmentPhase.status,
    'choosing_candidate',
  )
  const replacementCandidate = batch.candidates[1]
  assert.ok(replacementCandidate)
  store.getState().selectFusionCandidateMaterial(
    replacementCandidate.id,
  )
  const changedPhase = store.getState().fusionPhase
  assert.equal(changedPhase.status, 'configuring')

  if (changedPhase.status === 'configuring') {
    assert.equal(
      changedPhase.selection.candidateMaterialId,
      replacementCandidate.id,
    )
  }

  store.getState().closeFusion()

  assert.equal(store.getState().recruitmentPhase.status, 'choosing_candidate')
  assert.deepEqual(store.getState().roster, [mainCharacter])
})

test('atomically mixes a candidate with formal materials and clears the whole batch', () => {
  const store = createTestRoundStore(() =>
    FUSION_CONFIG.maximumNewSkillDiscoveryChance)
  const mainCharacter = createRosterCharacter('main')
  const rosterMaterial = createRosterCharacter('roster-material')
  store.setState({
    roster: [
      mainCharacter,
      rosterMaterial,
    ],
  })
  const batch = openCandidateBatch(store)
  const candidate = batch.candidates[0]
  assert.ok(candidate)

  store.getState().openFusionWithCandidate(candidate.id)
  store.getState().selectFusionMainCharacter(mainCharacter.id)
  store.getState().toggleFusionRosterMaterial(rosterMaterial.id)
  store.getState().selectFusionTargetSkill('active')

  const preview = store.getState().getFusionPreview()
  assert.equal(preview.ok, true)

  if (!preview.ok) {
    return
  }

  assert.equal(
    preview.preview.totalSkillExperience,
    FUSION_CONFIG.candidateMaterialBaseSkillExperience
      + FUSION_CONFIG.rosterMaterialBaseSkillExperience,
  )
  assert.deepEqual(store.getState().confirmFusion(), {
    ok: true,
    status: 'completed',
  })
  assert.deepEqual(
    store.getState().roster.map(({ id }) => id),
    [mainCharacter.id],
  )
  assert.deepEqual(store.getState().recruitmentPhase, {
    status: 'closed',
  })
  assert.deepEqual(store.getState().fusionPhase, {
    status: 'closed',
  })
})

test('keeps the batch through discovery and clears it with the final skill choice', () => {
  const store = createTestRoundStore(() => 0)
  const mainCharacter = createRosterCharacter('main')
  store.setState({
    roster: [mainCharacter],
  })
  const batch = openCandidateBatch(store)
  const candidate = batch.candidates[0]
  assert.ok(candidate)

  store.getState().openFusionWithCandidate(candidate.id)
  store.getState().selectFusionMainCharacter(mainCharacter.id)
  store.getState().selectFusionTargetSkill('passive')

  assert.deepEqual(store.getState().confirmFusion(), {
    ok: true,
    status: 'awaiting_new_skill_choice',
  })
  assert.equal(
    store.getState().recruitmentPhase.status,
    'choosing_candidate',
  )
  assert.deepEqual(store.getState().resolveFusionNewSkill('accept_new'), {
    ok: true,
  })
  assert.deepEqual(store.getState().recruitmentPhase, {
    status: 'closed',
  })
  assert.equal(store.getState().roster.length, 1)
  assert.ok(
    store.getState().roster.every(({ id }) => id !== candidate.id),
  )
})

test('uses a candidate as material at full capacity without entering replacement', () => {
  const store = createTestRoundStore(() =>
    FUSION_CONFIG.maximumNewSkillDiscoveryChance)
  const fullRoster = Array.from(
    {
      length: store.getState().rosterCapacity,
    },
    (_, characterIndex) =>
      createRosterCharacter(`full-roster-${characterIndex}`),
  )
  store.setState({
    roster: fullRoster,
  })
  const batch = openCandidateBatch(store)
  const candidate = batch.candidates[0]
  const mainCharacter = fullRoster[0]
  assert.ok(candidate)
  assert.ok(mainCharacter)

  store.getState().openFusionWithCandidate(candidate.id)
  store.getState().selectFusionMainCharacter(mainCharacter.id)
  store.getState().selectFusionTargetSkill('active')

  assert.deepEqual(store.getState().confirmFusion(), {
    ok: true,
    status: 'completed',
  })
  assert.equal(store.getState().roster.length, fullRoster.length)
  assert.deepEqual(store.getState().recruitmentPhase, {
    status: 'closed',
  })
  assert.ok(
    store.getState().roster.every(
      ({ id }) => !batch.candidates.some(
        (batchCandidate) => batchCandidate.id === id,
      ),
    ),
  )
})

test('rejects a stale candidate without rolling or partially changing state', () => {
  let fusionRandomCallCount = 0
  const store = createTestRoundStore(() => {
    fusionRandomCallCount += 1
    return FUSION_CONFIG.maximumNewSkillDiscoveryChance
  })
  const mainCharacter = createRosterCharacter('main')
  store.setState({
    roster: [mainCharacter],
  })
  const batch = openCandidateBatch(store)
  const candidate = batch.candidates[0]
  assert.ok(candidate)

  store.getState().openFusionWithCandidate(candidate.id)
  store.getState().selectFusionMainCharacter(mainCharacter.id)
  store.getState().selectFusionTargetSkill('active')
  const randomCallsAfterRecruitment = fusionRandomCallCount
  store.setState({
    recruitmentPhase: {
      status: 'choosing_candidate',
      batch: {
        candidates: batch.candidates.filter(
          ({ id }) => id !== candidate.id,
        ),
      },
    },
  })

  assert.deepEqual(store.getState().confirmFusion(), {
    ok: false,
    reason: 'candidate_not_found',
  })
  assert.equal(fusionRandomCallCount, randomCallsAfterRecruitment)
  assert.deepEqual(store.getState().roster, [mainCharacter])
  assert.equal(store.getState().fusionPhase.status, 'configuring')
  assert.equal(
    store.getState().recruitmentPhase.status,
    'choosing_candidate',
  )
})

test('rejects opening fusion with a candidate outside the current batch', () => {
  const store = createTestRoundStore()

  assert.deepEqual(
    store.getState().openFusionWithCandidate('missing-candidate'),
    {
      ok: false,
      reason: 'candidate_batch_not_found',
    },
  )

  openCandidateBatch(store)

  assert.deepEqual(
    store.getState().openFusionWithCandidate('missing-candidate'),
    {
      ok: false,
      reason: 'candidate_not_found',
    },
  )
  assert.deepEqual(store.getState().fusionPhase, {
    status: 'closed',
  })
})
