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
  calculateNewSkillDiscoveryChance,
} from '../../../src/service/fusion/calculateNewSkillDiscoveryChance.ts'
import {
  createRosterFusionPreview,
} from '../../../src/service/fusion/createRosterFusionPreview.ts'
import {
  confirmRosterFusion,
  resolvePendingRosterFusion,
} from '../../../src/service/fusion/resolveRosterFusion.ts'
import {
  createCandidateCharacter,
  createRosterCharacter,
} from '../../fixtures/createRosterCharacter.ts'

const mainCharacter = createRosterCharacter('main')
const rosterMaterial = createRosterCharacter('roster-material')
const candidate = createCandidateCharacter('candidate')
const otherCandidate = createCandidateCharacter('other-candidate')
const batch = {
  candidates: [
    candidate,
    otherCandidate,
  ],
}

test('previews one candidate as the only material without roster dues or seats', () => {
  const result = createRosterFusionPreview({
    candidateBatch: batch,
    config: FUSION_CONFIG,
    professions: PROFESSIONS,
    roster: [mainCharacter],
    selection: {
      candidateMaterialId: candidate.id,
      mainCharacterId: mainCharacter.id,
      rosterMaterialCharacterIds: [],
      targetSkillType: 'active',
    },
    unavailableCharacterIds: new Set(),
  })

  assert.equal(result.ok, true)

  if (!result.ok) {
    return
  }

  assert.equal(result.preview.materials.length, 1)
  assert.equal(result.preview.materials[0]?.source, 'candidate')
  assert.equal(
    result.preview.materials[0]?.character,
    candidate,
  )
  assert.equal(result.preview.releasedRosterCapacity, 0)
  assert.equal(result.preview.totalLostDuesPerSecond, 0)
  assert.equal(
    result.preview.totalSkillExperience,
    FUSION_CONFIG.candidateMaterialBaseSkillExperience,
  )
  assert.equal(
    result.preview.materials[0]?.baseSkillExperience,
    FUSION_CONFIG.candidateMaterialBaseSkillExperience,
  )
  assert.equal(
    result.preview.materials[0]?.recoveredSkillExperience,
    0,
  )
  assert.equal(
    result.preview.newSkillDiscoveryChance,
    FUSION_CONFIG.baseNewSkillDiscoveryChance,
  )
})

test('combines candidate and formal materials using their own configured experience', () => {
  const result = createRosterFusionPreview({
    candidateBatch: batch,
    config: FUSION_CONFIG,
    professions: PROFESSIONS,
    roster: [
      mainCharacter,
      rosterMaterial,
    ],
    selection: {
      candidateMaterialId: candidate.id,
      mainCharacterId: mainCharacter.id,
      rosterMaterialCharacterIds: [rosterMaterial.id],
      targetSkillType: 'passive',
    },
    unavailableCharacterIds: new Set(),
  })

  assert.equal(result.ok, true)

  if (!result.ok) {
    return
  }

  assert.equal(
    result.preview.totalSkillExperience,
    FUSION_CONFIG.candidateMaterialBaseSkillExperience
      + FUSION_CONFIG.rosterMaterialBaseSkillExperience,
  )
  assert.equal(result.preview.releasedRosterCapacity, 1)
  assert.equal(
    result.preview.newSkillDiscoveryChance,
    calculateNewSkillDiscoveryChance({
      config: FUSION_CONFIG,
      materialCount: 2,
    }),
  )
})

test('rejects a candidate that is absent from the current batch', () => {
  const selection = {
    candidateMaterialId: candidate.id,
    mainCharacterId: mainCharacter.id,
    rosterMaterialCharacterIds: [],
    targetSkillType: 'active' as const,
  }

  assert.deepEqual(
    createRosterFusionPreview({
      candidateBatch: null,
      config: FUSION_CONFIG,
      professions: PROFESSIONS,
      roster: [mainCharacter],
      selection,
      unavailableCharacterIds: new Set(),
    }),
    {
      ok: false,
      reason: 'candidate_batch_not_found',
    },
  )
  assert.deepEqual(
    createRosterFusionPreview({
      candidateBatch: {
        candidates: [otherCandidate],
      },
      config: FUSION_CONFIG,
      professions: PROFESSIONS,
      roster: [mainCharacter],
      selection,
      unavailableCharacterIds: new Set(),
    }),
    {
      ok: false,
      reason: 'candidate_not_found',
    },
  )
})

test('never adds a consumed candidate to the formal roster', () => {
  const result = confirmRosterFusion({
    activeSkills: ACTIVE_SKILLS,
    candidateBatch: batch,
    config: FUSION_CONFIG,
    passiveAbilities: PASSIVE_ABILITIES,
    professions: PROFESSIONS,
    randomSource: () =>
      FUSION_CONFIG.maximumNewSkillDiscoveryChance,
    roster: [mainCharacter],
    selection: {
      candidateMaterialId: candidate.id,
      mainCharacterId: mainCharacter.id,
      rosterMaterialCharacterIds: [],
      targetSkillType: 'active',
    },
    unavailableCharacterIds: new Set(),
  })

  assert.equal(result.ok, true)

  if (!result.ok || result.status !== 'completed') {
    return
  }

  assert.deepEqual(
    result.roster.map(({ id }) => id),
    [mainCharacter.id],
  )
  assert.ok(
    result.roster.every(({ id }) => id !== candidate.id),
  )
})

test('requires the same candidate batch until a pending skill choice completes', () => {
  const confirmation = confirmRosterFusion({
    activeSkills: ACTIVE_SKILLS,
    candidateBatch: batch,
    config: FUSION_CONFIG,
    passiveAbilities: PASSIVE_ABILITIES,
    professions: PROFESSIONS,
    randomSource: () => 0,
    roster: [mainCharacter],
    selection: {
      candidateMaterialId: candidate.id,
      mainCharacterId: mainCharacter.id,
      rosterMaterialCharacterIds: [],
      targetSkillType: 'active',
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

  assert.deepEqual(
    resolvePendingRosterFusion({
      candidateBatch: null,
      choice: 'keep_original',
      pendingResult: confirmation.pendingResult,
      roster: [mainCharacter],
    }),
    {
      ok: false,
      reason: 'candidate_batch_not_found',
    },
  )
  assert.equal(
    resolvePendingRosterFusion({
      candidateBatch: batch,
      choice: 'keep_original',
      pendingResult: confirmation.pendingResult,
      roster: [mainCharacter],
    }).ok,
    true,
  )
})
