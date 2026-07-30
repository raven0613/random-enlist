import assert from 'node:assert/strict'
import {
  CHARACTER_GENERATION_CONFIG,
} from '../../../src/configs/character/characterGenerationConfig.ts'
import {
  CHAMPION_CONFIG,
  CHAMPION_CONFIG_VERSIONS,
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
  LEVEL_CONTENT_VERSIONS,
} from '../../../src/configs/levels/levelContent.ts'
import {
  RECRUITMENT_CONFIG,
} from '../../../src/configs/recruitment/recruitmentConfig.ts'
import {
  createSaveDocument,
} from '../../../src/service/save/createSaveDocument.ts'
import type {
  RoundSaveData,
  SaveDocument,
} from '../../../src/service/save/saveTypes.ts'
import type {
  RoundLevelMap,
} from '../../../src/service/levels/levelTypes.ts'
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
  championConfigVersions: CHAMPION_CONFIG_VERSIONS,
  formationConfig: FORMATION_CONFIG,
  fusionConfig: FUSION_CONFIG,
  levelContent: LEVEL_CONTENT,
  levelContentVersions: LEVEL_CONTENT_VERSIONS,
  monsters: MONSTERS,
  recruitmentConfig: RECRUITMENT_CONFIG,
}

export function createPopulatedTestRoundStore() {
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

  return store
}

export function createValidSaveDocument() {
  const store = createPopulatedTestRoundStore()

  return createSaveDocument({
    createdAtEpochMilliseconds: 1_000,
    championConfig: CHAMPION_CONFIG,
    currentRound: createRoundSaveData(store.getState()),
    gameVersion: 'test',
    revision: 1,
    saveId: 'save-test',
    savedAtEpochMilliseconds: 2_000,
    champion: store.getState().champion,
  })
}

export type SchemaThreeSaveDocumentFixture =
  Omit<SaveDocument, 'schemaVersion' | 'currentRound'> & {
    readonly schemaVersion: 3
    readonly currentRound:
      Omit<RoundSaveData, 'roundMap'> & {
        readonly roundMap: RoundLevelMap
      }
  }

export function createSchemaThreeSaveDocument():
  SchemaThreeSaveDocumentFixture {
  const store = createPopulatedTestRoundStore()
  const document = createSaveDocument({
    createdAtEpochMilliseconds: 1_000,
    championConfig: CHAMPION_CONFIG,
    currentRound: createRoundSaveData(store.getState()),
    gameVersion: 'test',
    revision: 1,
    saveId: 'schema-three-save-test',
    savedAtEpochMilliseconds: 2_000,
    champion: store.getState().champion,
  })
  const legacyRoundMap = JSON.parse(
    JSON.stringify(store.getState().roundMap),
  ) as {
    finalMissionId?: unknown
    finalStage: { bossDisplayName?: unknown }
    sideStages: Array<{ bossDisplayName?: unknown }>
  }

  delete legacyRoundMap.finalMissionId
  legacyRoundMap.sideStages.forEach((stage) => {
    delete stage.bossDisplayName
  })
  delete legacyRoundMap.finalStage.bossDisplayName

  return {
    ...document,
    champion: store.getState().champion,
    schemaVersion: 3,
    currentRound: {
      ...document.currentRound,
      roundMap: legacyRoundMap,
    },
  } as unknown as SchemaThreeSaveDocumentFixture
}
