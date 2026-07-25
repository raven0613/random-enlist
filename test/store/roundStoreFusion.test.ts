import assert from 'node:assert/strict'
import test from 'node:test'
import {
  FUSION_CONFIG,
} from '../../src/configs/fusion/fusionConfig.ts'
import {
  FORMATION_CONFIG,
} from '../../src/configs/combat/formationConfig.ts'
import {
  assignFormationMember,
} from '../../src/service/combat/formation/formationOperations.ts'
import {
  createRosterCharacter,
} from '../fixtures/createRosterCharacter.ts'
import {
  createTestRoundStore,
} from './roundStoreTestFactory.ts'

const mainCharacter = createRosterCharacter('main')
const firstMaterial = createRosterCharacter('material-1')
const secondMaterial = createRosterCharacter('material-2')
const roster = [
  mainCharacter,
  firstMaterial,
  secondMaterial,
]

function configureFusion(
  store: ReturnType<typeof createTestRoundStore>,
): void {
  store.getState().openFusion()
  store.getState().selectFusionMainCharacter(mainCharacter.id)
  store.getState().toggleFusionRosterMaterial(firstMaterial.id)
  store.getState().toggleFusionRosterMaterial(secondMaterial.id)
  store.getState().selectFusionTargetSkill('active')
}

test('opens and cancels a formal-character fusion without changing roster', () => {
  const store = createTestRoundStore()
  store.setState({
    roster,
  })

  store.getState().openFusion()

  assert.deepEqual(store.getState().fusionPhase, {
    status: 'configuring',
    selection: {
      candidateMaterialId: null,
      mainCharacterId: null,
      rosterMaterialCharacterIds: [],
      targetSkillType: null,
    },
  })

  configureFusion(store)
  store.getState().closeFusion()

  assert.deepEqual(store.getState().fusionPhase, {
    status: 'closed',
  })
  assert.equal(store.getState().roster, roster)
})

test('atomically applies experience and removes all formal materials', () => {
  const store = createTestRoundStore(() =>
    FUSION_CONFIG.maximumNewSkillDiscoveryChance)
  store.setState({
    roster,
  })
  configureFusion(store)

  const result = store.getState().confirmFusion()
  const state = store.getState()

  assert.deepEqual(result, {
    ok: true,
    status: 'completed',
  })
  assert.deepEqual(state.fusionPhase, {
    status: 'closed',
  })
  assert.deepEqual(
    state.roster.map(({ id }) => id),
    [mainCharacter.id],
  )
  assert.ok(
    (state.roster[0]?.activeSkillProgress.experience ?? 0) > 0
    || (state.roster[0]?.activeSkillProgress.level ?? 1) > 1,
  )
  assert.equal(
    state.roster[0]?.lifetimeFusionExperienceReceived,
    mainCharacter.lifetimeFusionExperienceReceived
      + FUSION_CONFIG.rosterMaterialBaseSkillExperience * 2,
  )
})

test('preserves materials and locks fusion controls until a discovered skill is resolved', () => {
  const store = createTestRoundStore(() => 0)
  store.setState({
    roster,
  })
  configureFusion(store)

  const result = store.getState().confirmFusion()

  assert.deepEqual(result, {
    ok: true,
    status: 'awaiting_new_skill_choice',
  })
  assert.equal(
    store.getState().fusionPhase.status,
    'awaiting_new_skill_choice',
  )
  assert.equal(store.getState().roster, roster)

  store.getState().closeFusion()
  store.getState().toggleFusionRosterMaterial(firstMaterial.id)

  assert.equal(
    store.getState().fusionPhase.status,
    'awaiting_new_skill_choice',
  )
  assert.equal(store.getState().roster, roster)
  assert.deepEqual(store.getState().confirmFusion(), {
    ok: false,
    reason: 'new_skill_choice_pending',
  })

  assert.deepEqual(
    store.getState().resolveFusionNewSkill('keep_original'),
    {
      ok: true,
    },
  )
  assert.deepEqual(
    store.getState().roster.map(({ id }) => id),
    [mainCharacter.id],
  )
  assert.equal(
    store.getState().roster[0]?.lifetimeFusionExperienceReceived,
    mainCharacter.lifetimeFusionExperienceReceived
      + FUSION_CONFIG.rosterMaterialBaseSkillExperience * 2,
  )
  assert.deepEqual(store.getState().fusionPhase, {
    status: 'closed',
  })
})

test('rejects a fighting formation member without consuming any character', () => {
  const store = createTestRoundStore(() =>
    FUSION_CONFIG.maximumNewSkillDiscoveryChance)
  store.setState({
    roster,
  })
  const assignment = assignFormationMember({
    characterId: firstMaterial.id,
    config: FORMATION_CONFIG,
    formation: store.getState().currentFormation,
  })

  assert.equal(assignment.ok, true)

  if (!assignment.ok) {
    return
  }

  store.getState().commitCurrentFormation(assignment.formation)
  store.getState().beginBattle()
  configureFusion(store)

  assert.deepEqual(store.getState().confirmFusion(), {
    ok: false,
    reason: 'material_unavailable',
  })
  assert.equal(store.getState().roster, roster)
  assert.equal(store.getState().fusionPhase.status, 'configuring')

  store.getState().finishBattle('player_victory')

  assert.deepEqual(store.getState().confirmFusion(), {
    ok: true,
    status: 'completed',
  })
  assert.deepEqual(
    store.getState().roster.map(({ id }) => id),
    [mainCharacter.id],
  )
})

test('resetting the round closes any fusion state', () => {
  const store = createTestRoundStore()
  store.setState({
    roster,
  })
  configureFusion(store)

  store.getState().resetRound()

  assert.deepEqual(store.getState().fusionPhase, {
    status: 'closed',
  })
})
