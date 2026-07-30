import assert from 'node:assert/strict'
import test from 'node:test'
import {
  validateSaveDocument,
} from '../../../src/service/save/validation/validateSaveDocument.ts'
import {
  createRoundStoreHydrationData,
} from '../../../src/store/save/roundSaveData.ts'
import {
  createSchemaThreeSaveDocument,
  createValidSaveDocument,
  SAVE_VALIDATION_DEPENDENCIES,
} from './saveDocumentTestFactory.ts'

test('keeps a complete normalized fusion transaction loadable', () => {
  const document = createValidSaveDocument()
  const character = document.currentRound.roster[0]

  assert.ok(character)

  if (!character) {
    return
  }

  const result = validateSaveDocument({
    ...document,
    currentRound: {
      ...document.currentRound,
      fusionPhase: {
        status: 'awaiting_new_skill_choice',
        transaction: {
          selection: {
            candidateMaterialId: null,
            mainCharacterId: character.id,
            rosterMaterialCharacterIds: [],
            targetSkillType: 'active',
          },
          mainCharacterId: character.id,
          targetSkillType: 'active',
          projectedSkillProgress:
            character.activeSkillProgress,
          newSkill: {
            type: 'active',
            id: character.activeSkillId,
          },
          settledLifetimeFusionExperienceReceived:
            character.lifetimeFusionExperienceReceived,
        },
      },
    },
  }, SAVE_VALIDATION_DEPENDENCIES)

  assert.equal(result.ok, true)

  if (!result.ok) {
    return
  }

  const hydration = createRoundStoreHydrationData({
    champion: result.document.champion,
    currentRound: result.document.currentRound,
    dependencies: SAVE_VALIDATION_DEPENDENCIES,
  })

  assert.equal(
    hydration.fusionPhase.status,
    'awaiting_new_skill_choice',
  )
})

test('migrates schema three fusion character copy to changed fields', () => {
  const document = createSchemaThreeSaveDocument()
  const character = document.currentRound.roster[0]

  assert.ok(character)

  if (!character) {
    return
  }

  const settledMainCharacter = {
    ...character,
    activeSkillProgress: {
      ...character.activeSkillProgress,
      experience: character.activeSkillProgress.experience + 1,
    },
    lifetimeFusionExperienceReceived:
      character.lifetimeFusionExperienceReceived + 1,
  }
  const result = validateSaveDocument({
    ...document,
    currentRound: {
      ...document.currentRound,
      fusionPhase: {
        status: 'awaiting_active_skill_branch_choice',
        source: 'fusion',
        transaction: {
          selection: {
            candidateMaterialId: null,
            mainCharacterId: character.id,
            rosterMaterialCharacterIds: [],
            targetSkillType: 'active',
          },
          mainCharacterId: character.id,
          settledMainCharacter,
        },
      },
    },
  }, SAVE_VALIDATION_DEPENDENCIES)

  assert.equal(result.ok, true)

  if (!result.ok) {
    return
  }

  const savedPhase = result.document.currentRound.fusionPhase
  assert.equal(
    savedPhase.status,
    'awaiting_active_skill_branch_choice',
  )

  if (
    savedPhase.status
      !== 'awaiting_active_skill_branch_choice'
    || savedPhase.source !== 'fusion'
  ) {
    return
  }

  assert.equal(
    Object.prototype.hasOwnProperty.call(
      savedPhase.transaction,
      'settledMainCharacter',
    ),
    false,
  )
  const hydration = createRoundStoreHydrationData({
    champion: result.document.champion,
    currentRound: result.document.currentRound,
    dependencies: SAVE_VALIDATION_DEPENDENCIES,
  })

  assert.equal(
    hydration.fusionPhase.status,
    'awaiting_active_skill_branch_choice',
  )

  if (
    hydration.fusionPhase.status
      === 'awaiting_active_skill_branch_choice'
    && hydration.fusionPhase.source === 'fusion'
  ) {
    assert.deepEqual(
      hydration.fusionPhase.pendingResult.settledMainCharacter,
      settledMainCharacter,
    )
  }
})
