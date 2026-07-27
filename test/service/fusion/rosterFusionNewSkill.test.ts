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
} from '../../../src/service/fusion/resolveRosterFusion.ts'
import {
  createRosterCharacter,
} from '../../fixtures/createRosterCharacter.ts'

const mainCharacter = createRosterCharacter('main', {
  activeSkillProgress: {
    level: 1,
    experience: 20,
    branch: null,
  },
})
const firstMaterial = createRosterCharacter('material-1', {
  lifetimeFusionExperienceReceived: 5,
})
const secondMaterial = createRosterCharacter('material-2')
const roster = [
  mainCharacter,
  firstMaterial,
  secondMaterial,
]
const activeSelection = {
  candidateMaterialId: null,
  mainCharacterId: mainCharacter.id,
  rosterMaterialCharacterIds: [
    firstMaterial.id,
    secondMaterial.id,
  ],
  targetSkillType: 'active' as const,
}

test('limits an active target discovery to active skills and preserves materials pending choice', () => {
  const randomValues = [0, 1 - Number.EPSILON]
  let randomCallCount = 0
  const result = confirmRosterFusion({
    activeSkills: ACTIVE_SKILLS,
    candidateBatch: null,
    config: FUSION_CONFIG,
    passiveAbilities: PASSIVE_ABILITIES,
    professions: PROFESSIONS,
    randomSource: () => {
      const value = randomValues[randomCallCount]
      randomCallCount += 1
      assert.notEqual(value, undefined)
      return value
    },
    roster,
    selection: activeSelection,
    unavailableCharacterIds: new Set(),
  })

  assert.equal(result.ok, true)
  assert.equal(randomCallCount, 2)

  if (!result.ok || result.status !== 'awaiting_new_skill_choice') {
    return
  }

  assert.equal(result.roster, roster)
  assert.equal(result.pendingResult.newSkill.type, 'active')
  assert.notEqual(
    result.pendingResult.newSkill.id,
    mainCharacter.activeSkillId,
  )

  const completed = resolvePendingRosterFusion({
    candidateBatch: null,
    choice: 'keep_original',
    pendingResult: result.pendingResult,
    roster,
  })

  assert.equal(completed.ok, true)

  if (!completed.ok) {
    return
  }

  assert.deepEqual(
    completed.roster[0]?.activeSkillProgress,
    {
      ...result.pendingResult.preview.projectedSkillProgress,
      branch: mainCharacter.activeSkillProgress.branch,
    },
  )
  assert.equal(
    completed.roster[0]?.activeSkillId,
    mainCharacter.activeSkillId,
  )
  assert.equal(
    completed.roster[0]?.lifetimeFusionExperienceReceived,
    mainCharacter.lifetimeFusionExperienceReceived
      + result.pendingResult.preview.totalSkillExperience,
  )

  const accepted = resolvePendingRosterFusion({
    candidateBatch: null,
    choice: 'accept_new',
    pendingResult: result.pendingResult,
    roster,
  })

  assert.equal(accepted.ok, true)

  if (!accepted.ok) {
    return
  }

  assert.equal(
    accepted.roster[0]?.activeSkillId,
    result.pendingResult.newSkill.id,
  )
  assert.deepEqual(accepted.roster[0]?.activeSkillProgress, {
    level:
      result.pendingResult.preview.projectedSkillProgress.level,
    experience: 0,
    branch: null,
  })
  assert.deepEqual(
    accepted.roster[0]?.passiveAbilityProgress,
    mainCharacter.passiveAbilityProgress,
  )
  assert.equal(
    accepted.roster[0]?.lifetimeFusionExperienceReceived,
    mainCharacter.lifetimeFusionExperienceReceived
      + result.pendingResult.preview.totalSkillExperience,
  )
})

test('limits a passive target discovery to passive abilities and inherits its post-experience level', () => {
  const randomValues = [0, 0]
  let randomIndex = 0
  const passiveMain = {
    ...mainCharacter,
    passiveAbilityProgress: {
      level: 3,
      experience: 40,
    },
  }
  const fusionRoster = [
    passiveMain,
    firstMaterial,
  ]
  const confirmation = confirmRosterFusion({
    activeSkills: ACTIVE_SKILLS,
    candidateBatch: null,
    config: FUSION_CONFIG,
    passiveAbilities: PASSIVE_ABILITIES,
    professions: PROFESSIONS,
    randomSource: () => {
      const value = randomValues[randomIndex]
      randomIndex += 1
      assert.notEqual(value, undefined)
      return value
    },
    roster: fusionRoster,
    selection: {
      ...activeSelection,
      rosterMaterialCharacterIds: [firstMaterial.id],
      targetSkillType: 'passive',
    },
    unavailableCharacterIds: new Set(),
  })

  assert.equal(confirmation.ok, true)

  if (
    !confirmation.ok
    || confirmation.status !== 'awaiting_new_skill_choice'
  ) {
    return
  }

  assert.equal(confirmation.pendingResult.newSkill.type, 'passive')
  assert.notEqual(
    confirmation.pendingResult.newSkill.id,
    passiveMain.passiveAbilityId,
  )

  const result = resolvePendingRosterFusion({
    candidateBatch: null,
    choice: 'accept_new',
    pendingResult: confirmation.pendingResult,
    roster: fusionRoster,
  })

  assert.equal(result.ok, true)

  if (!result.ok) {
    return
  }

  const completedMain = result.roster[0]
  assert.ok(completedMain)
  assert.equal(
    completedMain.passiveAbilityId,
    confirmation.pendingResult.newSkill.id,
  )
  assert.deepEqual(completedMain.passiveAbilityProgress, {
    level:
      confirmation.pendingResult.preview.projectedSkillProgress.level,
    experience: 0,
  })
  assert.deepEqual(
    completedMain.activeSkillProgress,
    passiveMain.activeSkillProgress,
  )
  assert.equal(
    completedMain.lifetimeFusionExperienceReceived,
    passiveMain.lifetimeFusionExperienceReceived
      + confirmation.pendingResult.preview.totalSkillExperience,
  )
})

test('keeps pending fusion intact when a required roster character disappears', () => {
  const confirmation = confirmRosterFusion({
    activeSkills: ACTIVE_SKILLS,
    candidateBatch: null,
    config: FUSION_CONFIG,
    passiveAbilities: PASSIVE_ABILITIES,
    professions: PROFESSIONS,
    randomSource: () => 0,
    roster,
    selection: activeSelection,
    unavailableCharacterIds: new Set(),
  })

  assert.equal(confirmation.ok, true)

  if (
    !confirmation.ok
    || confirmation.status !== 'awaiting_new_skill_choice'
  ) {
    return
  }

  assert.deepEqual(
    resolvePendingRosterFusion({
      candidateBatch: null,
      choice: 'keep_original',
      pendingResult: confirmation.pendingResult,
      roster: roster.filter(({ id }) => id !== firstMaterial.id),
    }),
    {
      ok: false,
      reason: 'material_not_found',
    },
  )

  assert.deepEqual(
    resolvePendingRosterFusion({
      candidateBatch: null,
      choice: 'accept_new',
      pendingResult: confirmation.pendingResult,
      roster: roster.filter(({ id }) => id !== mainCharacter.id),
    }),
    {
      ok: false,
      reason: 'main_character_not_found',
    },
  )
})
