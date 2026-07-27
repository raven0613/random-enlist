import assert from 'node:assert/strict'
import test from 'node:test'
import {
  PROFESSIONS,
} from '../../../src/configs/character/professions.ts'
import {
  ACTIVE_SKILLS,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  PASSIVE_ABILITIES,
} from '../../../src/configs/combat/passiveAbilities.ts'
import {
  FUSION_CONFIG,
} from '../../../src/configs/fusion/fusionConfig.ts'
import {
  confirmRosterFusion,
  resolvePendingRosterFusion,
  resolvePendingRosterFusionBranch,
} from '../../../src/service/fusion/resolveRosterFusion.ts'
import {
  createRosterCharacter,
} from '../../fixtures/createRosterCharacter.ts'

const levelFourMain = createRosterCharacter('level-four-main', {
  activeSkillProgress: {
    level: 4,
    experience:
      FUSION_CONFIG.activeSkillProgression
        .experienceRequiredByLevel[3]
      - FUSION_CONFIG.rosterMaterialBaseSkillExperience,
    branch: null,
  },
})
const material = createRosterCharacter('material')
const roster = [levelFourMain, material]
const selection = {
  candidateMaterialId: null,
  mainCharacterId: levelFourMain.id,
  rosterMaterialCharacterIds: [material.id],
  targetSkillType: 'active' as const,
}

test('keeps materials until a newly level-five active skill branch is selected', () => {
  const confirmation = confirmRosterFusion({
    activeSkills: ACTIVE_SKILLS,
    candidateBatch: null,
    config: FUSION_CONFIG,
    passiveAbilities: PASSIVE_ABILITIES,
    professions: PROFESSIONS,
    randomSource: () =>
      FUSION_CONFIG.maximumNewSkillDiscoveryChance,
    roster,
    selection,
    unavailableCharacterIds: new Set(),
  })

  assert.equal(confirmation.ok, true)

  if (
    !confirmation.ok
    || confirmation.status
      !== 'awaiting_active_skill_branch_choice'
  ) {
    return
  }

  assert.equal(confirmation.roster, roster)
  assert.equal(
    confirmation.pendingResult.settledMainCharacter
      .activeSkillProgress.level,
    5,
  )
  assert.equal(
    confirmation.pendingResult.settledMainCharacter
      .activeSkillProgress.branch,
    null,
  )

  const completed = resolvePendingRosterFusionBranch({
    branch: 'B',
    candidateBatch: null,
    pendingResult: confirmation.pendingResult,
    roster,
  })

  assert.equal(completed.ok, true)

  if (!completed.ok) {
    return
  }

  assert.deepEqual(
    completed.roster.map(({ id }) => id),
    [levelFourMain.id],
  )
  assert.equal(
    completed.roster[0]?.activeSkillProgress.branch,
    'B',
  )
})

test('accepting a new level-five active skill continues to branch choice without committing', () => {
  const confirmation = confirmRosterFusion({
    activeSkills: ACTIVE_SKILLS,
    candidateBatch: null,
    config: FUSION_CONFIG,
    passiveAbilities: PASSIVE_ABILITIES,
    professions: PROFESSIONS,
    randomSource: () => 0,
    roster,
    selection,
    unavailableCharacterIds: new Set(),
  })

  assert.equal(confirmation.ok, true)

  if (
    !confirmation.ok
    || confirmation.status !== 'awaiting_new_skill_choice'
  ) {
    return
  }

  const skillChoice = resolvePendingRosterFusion({
    candidateBatch: null,
    choice: 'accept_new',
    pendingResult: confirmation.pendingResult,
    roster,
  })

  assert.equal(skillChoice.ok, true)

  if (!skillChoice.ok) {
    return
  }

  assert.equal(
    skillChoice.status,
    'awaiting_active_skill_branch_choice',
  )
  assert.equal(skillChoice.roster, roster)

  if (
    skillChoice.status
      !== 'awaiting_active_skill_branch_choice'
  ) {
    return
  }

  assert.equal(
    skillChoice.pendingResult.settledMainCharacter.activeSkillId,
    confirmation.pendingResult.newSkill.id,
  )
  assert.equal(
    skillChoice.pendingResult.settledMainCharacter
      .activeSkillProgress.branch,
    null,
  )
})

test('retains an already selected branch when keeping an existing level-five active skill', () => {
  const branchedMain = createRosterCharacter('branched-main', {
    activeSkillProgress: {
      level: 5,
      experience: 0,
      branch: 'C',
    },
  })
  const branchedRoster = [branchedMain, material]
  const confirmation = confirmRosterFusion({
    activeSkills: ACTIVE_SKILLS,
    candidateBatch: null,
    config: FUSION_CONFIG,
    passiveAbilities: PASSIVE_ABILITIES,
    professions: PROFESSIONS,
    randomSource: () =>
      FUSION_CONFIG.maximumNewSkillDiscoveryChance,
    roster: branchedRoster,
    selection: {
      ...selection,
      mainCharacterId: branchedMain.id,
    },
    unavailableCharacterIds: new Set(),
  })

  assert.equal(confirmation.ok, true)

  if (!confirmation.ok) {
    return
  }

  assert.equal(confirmation.status, 'completed')

  if (confirmation.status !== 'completed') {
    return
  }

  assert.equal(
    confirmation.roster[0]?.activeSkillProgress.branch,
    'C',
  )
})
