import assert from 'node:assert/strict'
import {
  CHARACTER_GENERATION_CONFIG,
} from '../../../src/configs/character/characterGenerationConfig.ts'
import {
  CHAMPION_CONFIG,
} from '../../../src/configs/champion/championConfig.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  FORMATION_CONFIG,
} from '../../../src/configs/combat/formationConfig.ts'
import {
  MONSTERS,
} from '../../../src/configs/combat/monsters.ts'
import {
  FUSION_CONFIG,
} from '../../../src/configs/fusion/fusionConfig.ts'
import {
  LEVEL_CONTENT,
} from '../../../src/configs/levels/levelContent.ts'
import {
  RECRUITMENT_CONFIG,
} from '../../../src/configs/recruitment/recruitmentConfig.ts'
import {
  createSaveDocumentV2,
} from '../../../src/service/save/createSaveDocument.ts'
import {
  createRoundSaveData,
} from '../../../src/store/save/roundSaveData.ts'
import {
  createTestRoundStore,
} from '../../store/roundStoreTestFactory.ts'

export const SAVE_VALIDATION_DEPENDENCIES = {
  characterGenerationConfig: CHARACTER_GENERATION_CONFIG,
  battleConfig: BATTLE_CONFIG,
  championConfig: CHAMPION_CONFIG,
  formationConfig: FORMATION_CONFIG,
  fusionConfig: FUSION_CONFIG,
  levelContent: LEVEL_CONTENT,
  monsters: MONSTERS,
  recruitmentConfig: RECRUITMENT_CONFIG,
}

export function createValidSaveDocument() {
  const store = createTestRoundStore()

  assert.deepEqual(store.getState().openRecruitment(), {
    ok: true,
  })

  const phase = store.getState().recruitmentPhase
  assert.equal(phase.status, 'choosing_candidate')

  if (phase.status !== 'choosing_candidate') {
    throw new Error('Expected a recruitment batch')
  }

  const candidate = phase.batch.candidates[0]
  assert.ok(candidate)
  assert.deepEqual(
    store.getState().selectCandidate(candidate.id),
    {
      ok: true,
    },
  )

  return createSaveDocumentV2({
    createdAtEpochMilliseconds: 1_000,
    currentRound: createRoundSaveData(store.getState()),
    gameVersion: 'test',
    revision: 1,
    saveId: 'save-test',
    savedAtEpochMilliseconds: 2_000,
    champion: store.getState().champion,
  })
}
