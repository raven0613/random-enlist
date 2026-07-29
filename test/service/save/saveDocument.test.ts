import assert from 'node:assert/strict'
import test from 'node:test'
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
  createSaveDocumentV1,
} from '../../../src/service/save/createSaveDocument.ts'
import {
  migrateSaveDocument,
} from '../../../src/service/save/migrations/migrateSaveDocument.ts'
import {
  validateSaveDocument,
} from '../../../src/service/save/validation/validateSaveDocument.ts'
import {
  createRoundSaveData,
} from '../../../src/store/save/roundSaveData.ts'
import {
  createTestRoundStore,
} from '../../store/roundStoreTestFactory.ts'

const VALIDATION_DEPENDENCIES = {
  characterGenerationConfig: CHARACTER_GENERATION_CONFIG,
  battleConfig: BATTLE_CONFIG,
  championConfig: CHAMPION_CONFIG,
  formationConfig: FORMATION_CONFIG,
  fusionConfig: FUSION_CONFIG,
  levelContent: LEVEL_CONTENT,
  monsters: MONSTERS,
  recruitmentConfig: RECRUITMENT_CONFIG,
}

function createValidSaveDocument() {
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

  return createSaveDocumentV1({
    createdAtEpochMilliseconds: 1_000,
    currentRound: createRoundSaveData(store.getState()),
    gameVersion: 'test',
    revision: 1,
    saveId: 'save-test',
    savedAtEpochMilliseconds: 2_000,
    champion: store.getState().champion,
  })
}

test('accepts a save document created from current round state', () => {
  const document = createValidSaveDocument()

  const result = validateSaveDocument(
    document,
    VALIDATION_DEPENDENCIES,
  )

  assert.equal(result.ok, true)
  assert.deepEqual(result.issues, [])
})

test('migrates a legacy document without economy audit using its current balance', () => {
  const document = createValidSaveDocument()
  const legacyRound = {
    ...document.currentRound,
  } as Record<string, unknown>
  delete legacyRound.economyAudit
  const legacyDocument = {
    ...document,
    schemaVersion: 0,
    currentRound: legacyRound,
  }

  const result = migrateSaveDocument(legacyDocument)

  assert.equal(result.ok, true)

  if (!result.ok) {
    return
  }

  assert.equal(result.document.schemaVersion, 1)
  assert.deepEqual(result.document.currentRound.economyAudit, {
    initialMoney: document.currentRound.money,
    duesIncome: 0,
    stageRewardIncome: 0,
    recruitmentSpending: 0,
    legacyBaseline: true,
  })

  const validation = validateSaveDocument(
    legacyDocument,
    VALIDATION_DEPENDENCIES,
  )
  assert.equal(validation.ok, true)
})

test('reports a missing current-version authority field instead of defaulting it', () => {
  const document = createValidSaveDocument()
  const currentRound = {
    ...document.currentRound,
  } as Record<string, unknown>
  delete currentRound.roster

  const result = validateSaveDocument(
    {
      ...document,
      currentRound,
    },
    VALIDATION_DEPENDENCIES,
  )

  assert.equal(result.ok, false)
  assert.ok(
    result.issues.some(
      ({ code, path }) =>
        code === 'SAVE_REQUIRED_FIELD_MISSING'
        && path === 'currentRound.roster',
    ),
  )
})

test('collects invalid character stats and economy inconsistency together', () => {
  const document = createValidSaveDocument()
  const character = document.currentRound.roster[0]
  assert.ok(character)

  const result = validateSaveDocument(
    {
      ...document,
      currentRound: {
        ...document.currentRound,
        money: document.currentRound.money + 1,
        roster: [
          {
            ...character,
            stats: {
              ...character.stats,
              attack:
                CHARACTER_GENERATION_CONFIG.statConfigs.attack.max
                + CHARACTER_GENERATION_CONFIG.statConfigs.attack.step,
            },
          },
        ],
      },
    },
    VALIDATION_DEPENDENCIES,
  )

  assert.equal(result.ok, false)
  assert.ok(
    result.issues.some(
      ({ code, path }) =>
        code === 'CHARACTER_STAT_INVALID'
        && path === 'currentRound.roster[0].stats',
    ),
  )
  assert.ok(
    result.issues.some(
      ({ code, path }) =>
        code === 'ECONOMY_BALANCE_MISMATCH'
        && path === 'currentRound.money',
    ),
  )
})

test('rejects a balanced money edit when its stage reward audit has no completed stage', () => {
  const document = createValidSaveDocument()

  const result = validateSaveDocument(
    {
      ...document,
      currentRound: {
        ...document.currentRound,
        money: document.currentRound.money + 10,
        economyAudit: {
          ...document.currentRound.economyAudit,
          stageRewardIncome:
            document.currentRound.economyAudit.stageRewardIncome
            + 10,
        },
      },
    },
    VALIDATION_DEPENDENCIES,
  )

  assert.equal(result.ok, false)
  assert.ok(
    result.issues.some(
      ({ code }) =>
        code === 'ECONOMY_STAGE_REWARD_MISMATCH',
    ),
  )
})

test('rejects a save document from an unknown future schema', () => {
  const document = createValidSaveDocument()

  const result = migrateSaveDocument({
    ...document,
    schemaVersion: 999,
  })

  assert.equal(result.ok, false)
  assert.ok(
    result.issues.some(
      ({ code }) => code === 'SAVE_SCHEMA_VERSION_UNSUPPORTED',
    ),
  )
})
