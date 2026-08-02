import assert from 'node:assert/strict'
import test from 'node:test'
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
  createBattleSetup,
} from '../../../src/service/combat/battle/createBattleSetup.ts'
import {
  assignFormationMember,
  createEmptyFormation,
} from '../../../src/service/combat/formation/formationOperations.ts'
import {
  LEVEL_CONTENT,
} from '../../../src/configs/levels/levelContent.ts'
import {
  migrateSaveDocument,
} from '../../../src/service/save/migrations/migrateSaveDocument.ts'
import {
  validateSaveDocument,
} from '../../../src/service/save/validation/validateSaveDocument.ts'
import {
  CURRENT_SAVE_SCHEMA_VERSION,
} from '../../../src/service/save/saveTypes.ts'
import {
  createRosterCharacter,
} from '../../fixtures/createRosterCharacter.ts'
import {
  createSchemaThreeSaveDocument,
  createValidSaveDocument,
  SAVE_VALIDATION_DEPENDENCIES as VALIDATION_DEPENDENCIES,
} from './saveDocumentTestFactory.ts'

test('accepts a save document created from current round state', () => {
  const document = createValidSaveDocument()

  const result = validateSaveDocument(
    document,
    VALIDATION_DEPENDENCIES,
  )

  assert.equal(result.ok, true)
  assert.deepEqual(result.issues, [])
  assert.deepEqual(result.ok ? result.repairs : [], [])
})

test('accepts and validates a saved next champion candidate', () => {
  const document = createValidSaveDocument()
  const championSnapshot =
    createSchemaThreeSaveDocument().champion
  const result = validateSaveDocument(
    {
      ...document,
      currentRound: {
        ...document.currentRound,
        nextChampionCandidate: {
          ...championSnapshot,
          id: 'next-champion-candidate',
          name: '下輪候選',
        },
      },
    },
    VALIDATION_DEPENDENCIES,
  )

  assert.equal(result.ok, true)
  assert.deepEqual(result.issues, [])
})

test('accepts an earlier round snapshot with only uniform enemy scaling', () => {
  const scalarOnlyDocument = JSON.parse(
    JSON.stringify(
      createSchemaThreeSaveDocument(),
      (key, value) =>
        key === 'statMultipliers'
          ? undefined
          : value,
    ),
  ) as unknown

  const result = validateSaveDocument(
    scalarOnlyDocument,
    VALIDATION_DEPENDENCIES,
  )

  assert.equal(result.ok, true)
  assert.deepEqual(result.issues, [])
})

test('removes legacy enemy scaling after static ID migration', () => {
  const perStatOnlyDocument = JSON.parse(
    JSON.stringify(
      createSchemaThreeSaveDocument(),
      (key, value) =>
        key === 'statMultiplier'
          ? undefined
          : value,
    ),
  ) as unknown

  const result = validateSaveDocument(
    perStatOnlyDocument,
    VALIDATION_DEPENDENCIES,
  )

  assert.equal(result.ok, true)

  if (!result.ok) {
    return
  }

  assert.equal(
    JSON.stringify(result.document.currentRound.roundMap)
      .includes('statMultiplier'),
    false,
  )
})

test('uses archived static scaling when legacy scaling is missing', () => {
  const result = validateSaveDocument(
    JSON.parse(JSON.stringify(
      createSchemaThreeSaveDocument(),
      (key, value) =>
        key === 'statMultiplier'
        || key === 'statMultipliers'
          ? undefined
          : value,
    )),
    VALIDATION_DEPENDENCIES,
  )

  assert.equal(result.ok, true)

  if (!result.ok) {
    return
  }

  assert.equal(
    JSON.stringify(result.document.currentRound.roundMap)
      .includes('statMultipliers'),
    false,
  )
})

test('creates a battle from a scalar-only encounter snapshot', () => {
  const character = createRosterCharacter('legacy-battle-member')
  const formationResult = assignFormationMember({
    characterId: character.id,
    config: FORMATION_CONFIG,
    formation: createEmptyFormation({
      config: FORMATION_CONFIG,
      formationId: 'legacy-battle-formation',
      formationName: '舊版戰鬥編隊',
    }),
  })
  const monster = MONSTERS[0]

  assert.equal(formationResult.ok, true)
  assert.ok(monster)

  if (!formationResult.ok) {
    return
  }

  const encounter = {
    id: 'legacy-scalar-encounter',
    displayName: '舊版單一倍率遭遇',
    challengeTags: monster.challengeRoles,
    waves: [{
      id: 'main',
      arrivalTimeSeconds: 0,
      enemies: [{
        instanceId: 'legacy-scalar-enemy',
        monsterId: monster.id,
        positionRatio: 0.5,
        statMultiplier: 1.2,
        activeSkillLevel: monster.activeSkillLevel,
        activeSkillBranch: monster.activeSkillBranch,
        passiveAbilities: monster.passiveAbilities,
      }],
    }],
  }
  const setup = createBattleSetup({
    battleConfig: BATTLE_CONFIG,
    encounter,
    formation: formationResult.formation,
    monsters: MONSTERS,
    roster: [character],
  })
  assert.equal(setup.scenario.type, 'defense')

  if (setup.scenario.type !== 'defense') {
    return
  }

  const enemy = setup.scenario.waves[0]?.combatants[0]
  assert.ok(enemy)
  assert.equal(
    enemy.stats.health,
    monster.stats.health * 1.2,
  )
  assert.equal(
    enemy.stats.attack,
    monster.stats.attack * 1.2,
  )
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

  const result = migrateSaveDocument(
    legacyDocument,
    VALIDATION_DEPENDENCIES,
  )

  assert.equal(result.ok, true)

  if (!result.ok) {
    return
  }

  assert.equal(
    result.document.schemaVersion,
    CURRENT_SAVE_SCHEMA_VERSION,
  )
  assert.equal(
    Object.prototype.hasOwnProperty.call(
      result.document.currentRound,
      'economyAudit',
    ),
    false,
  )
  assert.equal(
    result.document.currentRound.money,
    document.currentRound.money,
  )
  assert.equal(
    result.document.currentRound.nextChampionCandidate,
    null,
  )

  const validation = validateSaveDocument(
    legacyDocument,
    VALIDATION_DEPENDENCIES,
  )
  assert.equal(validation.ok, true)
})

test('migrates schema one saves with no champion candidate to an empty candidate', () => {
  const document = createValidSaveDocument()
  const currentRound = {
    ...document.currentRound,
  } as Record<string, unknown>
  delete currentRound.nextChampionCandidate

  const result = migrateSaveDocument(
    {
      ...document,
      schemaVersion: 1,
      currentRound,
    },
    VALIDATION_DEPENDENCIES,
  )

  assert.equal(result.ok, true)

  if (!result.ok) {
    return
  }

  assert.equal(
    result.document.schemaVersion,
    CURRENT_SAVE_SCHEMA_VERSION,
  )
  assert.equal(
    result.document.currentRound.nextChampionCandidate,
    null,
  )
})

test('repairs missing fields in a current-version document', () => {
  const document = createValidSaveDocument()
  const currentRound = {
    ...document.currentRound,
  } as Record<string, unknown>
  delete currentRound.roster
  delete currentRound.nextChampionCandidate

  const result = validateSaveDocument(
    {
      ...document,
      currentRound,
    },
    VALIDATION_DEPENDENCIES,
  )

  assert.equal(result.ok, true)

  if (!result.ok) {
    return
  }

  assert.deepEqual(result.document.currentRound.roster, [])
  assert.equal(
    result.document.currentRound.nextChampionCandidate,
    null,
  )
  assert.ok(
    result.repairs.some(
      ({ path }) => path === 'currentRound.roster',
    ),
  )
  assert.ok(
    result.repairs.some(
      ({ path }) =>
        path === 'currentRound.nextChampionCandidate',
    ),
  )
})

test('validates an old generated map independently of live level tuning', () => {
  const document = createValidSaveDocument()
  const result = validateSaveDocument(
    document,
    {
      ...VALIDATION_DEPENDENCIES,
      levelContent: {
        ...LEVEL_CONTENT,
        rules: {
          ...LEVEL_CONTENT.rules,
          rulesVersion: 'round-level-v-next',
          sideStageCount:
            LEVEL_CONTENT.rules.sideStageCount + 3,
          finalStageUnlockBossCount:
            LEVEL_CONTENT.rules.finalStageUnlockBossCount + 3,
        },
        stageBlueprints: LEVEL_CONTENT.stageBlueprints.map(
          (blueprint) => ({
            ...blueprint,
            completionMoney: blueprint.completionMoney + 1,
          }),
        ),
      },
    },
  )

  assert.equal(result.ok, true)
})

test('rejects a save document from an unknown future schema', () => {
  const document = createValidSaveDocument()

  const result = migrateSaveDocument(
    {
      ...document,
      schemaVersion: 999,
    },
    VALIDATION_DEPENDENCIES,
  )

  assert.equal(result.ok, false)
  assert.ok(
    result.issues.some(
      ({ code }) => code === 'SAVE_SCHEMA_VERSION_UNSUPPORTED',
    ),
  )
})
