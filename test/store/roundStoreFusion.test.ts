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

function assignFormationCharacters(
  store: ReturnType<typeof createTestRoundStore>,
  characterIds: readonly string[],
) {
  let formation = store.getState().currentFormation

  for (const characterId of characterIds) {
    const assignment = assignFormationMember({
      characterId,
      config: FORMATION_CONFIG,
      formation,
    })

    assert.equal(assignment.ok, true)

    if (assignment.ok) {
      formation = assignment.formation
    }
  }

  assert.deepEqual(
    store.getState().commitCurrentFormation(formation),
    {
      ok: true,
    },
  )

  return formation
}

function getAssignedCharacterIds(
  store: ReturnType<typeof createTestRoundStore>,
): readonly string[] {
  return store.getState().currentFormation.slots.flatMap(
    ({ characterId }) =>
      characterId === null ? [] : [characterId],
  )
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
  const assignedFormation = assignFormationCharacters(
    store,
    [firstMaterial.id, secondMaterial.id],
  )
  assert.equal(
    store
      .getState()
      .saveCurrentFormationAsTemplate(assignedFormation)
      .ok,
    true,
  )
  const templatesBeforeFusion =
    store.getState().formationTemplates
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
  assert.deepEqual(getAssignedCharacterIds(store), [])
  assert.equal(
    store.getState().formationTemplates,
    templatesBeforeFusion,
  )
  assert.deepEqual(
    templatesBeforeFusion[0]?.slots.flatMap(
      ({ characterId }) =>
        characterId === null ? [] : [characterId],
    ),
    [firstMaterial.id, secondMaterial.id],
  )
})

test('preserves materials and locks fusion controls until a discovered skill is resolved', () => {
  const store = createTestRoundStore(() => 0)
  store.setState({
    roster,
  })
  assignFormationCharacters(
    store,
    [firstMaterial.id, secondMaterial.id],
  )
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
  assert.deepEqual(
    getAssignedCharacterIds(store),
    [firstMaterial.id, secondMaterial.id],
  )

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
  assert.deepEqual(getAssignedCharacterIds(store), [])
})

test('keeps a level-five fusion atomic until its active branch is selected', () => {
  const store = createTestRoundStore(() =>
    FUSION_CONFIG.maximumNewSkillDiscoveryChance)
  const branchMain = createRosterCharacter('branch-main', {
    activeSkillProgress: {
      level: 4,
      experience:
        FUSION_CONFIG.activeSkillProgression
          .experienceRequiredByLevel[3]
        - FUSION_CONFIG.rosterMaterialBaseSkillExperience,
      branch: null,
    },
  })
  const branchRoster = [branchMain, firstMaterial]
  store.setState({
    roster: branchRoster,
  })
  assignFormationCharacters(store, [firstMaterial.id])
  store.getState().openFusion()
  store.getState().selectFusionMainCharacter(branchMain.id)
  store.getState().toggleFusionRosterMaterial(firstMaterial.id)
  store.getState().selectFusionTargetSkill('active')

  assert.deepEqual(store.getState().confirmFusion(), {
    ok: true,
    status: 'awaiting_active_skill_branch_choice',
  })
  assert.equal(store.getState().roster, branchRoster)
  assert.deepEqual(
    getAssignedCharacterIds(store),
    [firstMaterial.id],
  )

  store.getState().closeFusion()

  assert.equal(
    store.getState().fusionPhase.status,
    'awaiting_active_skill_branch_choice',
  )
  assert.equal(store.getState().roster, branchRoster)
  assert.deepEqual(
    store.getState().resolveFusionActiveSkillBranch('C'),
    {
      ok: true,
    },
  )
  assert.deepEqual(
    store.getState().roster.map(({ id }) => id),
    [branchMain.id],
  )
  assert.equal(
    store.getState().roster[0]?.activeSkillProgress.branch,
    'C',
  )
  assert.deepEqual(getAssignedCharacterIds(store), [])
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

test('lets an existing level-five branchless character complete a one-time branch choice', () => {
  const store = createTestRoundStore()
  const legacyCharacter = createRosterCharacter('legacy', {
    activeSkillProgress: {
      level: 5,
      experience: 0,
      branch: null,
    },
  })
  store.setState({
    roster: [legacyCharacter],
  })

  assert.deepEqual(
    store.getState().openActiveSkillBranchChoice(
      legacyCharacter.id,
    ),
    {
      ok: true,
    },
  )
  assert.deepEqual(store.getState().fusionPhase, {
    status: 'awaiting_active_skill_branch_choice',
    source: 'existing_character',
    characterId: legacyCharacter.id,
  })

  assert.deepEqual(
    store.getState().resolveFusionActiveSkillBranch('A'),
    {
      ok: true,
    },
  )
  assert.equal(
    store.getState().roster[0]?.activeSkillProgress.branch,
    'A',
  )
  assert.deepEqual(store.getState().fusionPhase, {
    status: 'closed',
  })
})

test('does not begin battle with an assigned character who still needs a branch', () => {
  const store = createTestRoundStore()
  const legacyCharacter = createRosterCharacter('legacy-fighter', {
    activeSkillProgress: {
      level: 5,
      experience: 0,
      branch: null,
    },
  })
  store.setState({
    roster: [legacyCharacter],
  })
  const assignment = assignFormationMember({
    characterId: legacyCharacter.id,
    config: FORMATION_CONFIG,
    formation: store.getState().currentFormation,
  })

  assert.equal(assignment.ok, true)

  if (!assignment.ok) {
    return
  }

  store.getState().commitCurrentFormation(assignment.formation)
  store.getState().beginBattle()

  assert.equal(store.getState().battleStatus, 'preparing')
})
