import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CHARACTER_GENERATION_CONFIG,
} from '../../../src/configs/character/characterGenerationConfig.ts'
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
  validateBattleSetup,
} from '../../../src/service/save/validation/validateBattleSetup.ts'
import type {
  SaveValidationIssue,
} from '../../../src/service/save/saveTypes.ts'
import {
  CURRENT_SAVE_SCHEMA_VERSION,
} from '../../../src/service/save/saveTypes.ts'
import {
  createRosterCharacter,
} from '../../fixtures/createRosterCharacter.ts'
import {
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
  const result = validateSaveDocument(
    {
      ...document,
      currentRound: {
        ...document.currentRound,
        nextChampionCandidate: {
          ...document.champion,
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
  const document = createValidSaveDocument()
  const scalarOnlyDocument = JSON.parse(
    JSON.stringify(
      document,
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

test('repairs a generated encounter that only has per-stat scaling', () => {
  const document = createValidSaveDocument()
  const perStatOnlyDocument = JSON.parse(
    JSON.stringify(
      document,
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

  const enemy = result.document.currentRound.roundMap.sideStages
    .flatMap(({ nodes }) => nodes)
    .flatMap(({ encounter }) => encounter?.enemies ?? [])[0]

  assert.ok(enemy?.statMultipliers)
  assert.equal(
    enemy.statMultiplier,
    enemy.statMultipliers.health,
  )
  assert.ok(
    result.repairs.some(
      ({ path, source }) =>
        path.endsWith('.statMultiplier')
        && source === 'derived',
    ),
  )
})

test('uses neutral scaling when both enemy scaling fields are missing', () => {
  const document = createValidSaveDocument()
  const result = validateSaveDocument(
    JSON.parse(JSON.stringify(
      document,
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

  assert.ok(
    result.repairs.some(
      ({ source, effect }) =>
        source === 'safe_default'
        && effect.includes('中性倍率 1'),
    ),
  )
})

test('reconstructs an in-progress battle from a scalar-only encounter snapshot', () => {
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
    enemies: [{
      instanceId: 'legacy-scalar-enemy',
      monsterId: monster.id,
      positionRatio: 0.5,
      statMultiplier: 1.2,
      activeSkillLevel: monster.activeSkillLevel,
      activeSkillBranch: monster.activeSkillBranch,
      passiveAbilities: monster.passiveAbilities,
    }],
  }
  const setup = createBattleSetup({
    battleConfig: BATTLE_CONFIG,
    encounter,
    formation: formationResult.formation,
    monsters: MONSTERS,
    roster: [character],
  })
  const issues: SaveValidationIssue[] = []

  validateBattleSetup(
    {
      activeExpedition: {
        abilityIds: [],
        stageId: 'legacy-stage',
      },
      battleSession: {
        kind: 'encounter',
        nodeId: 'legacy-node',
        setup,
        stageId: 'legacy-stage',
      },
      currentFormation: formationResult.formation,
      roster: [character],
      roundMap: {
        sideStages: [],
        finalStage: {
          id: 'legacy-stage',
          nodes: [{
            id: 'legacy-node',
            encounter,
          }],
        },
      },
    },
    BATTLE_CONFIG,
    MONSTERS,
    LEVEL_CONTENT.expeditionAbilities,
    issues,
  )

  assert.deepEqual(issues, [])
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

  assert.equal(
    result.document.schemaVersion,
    CURRENT_SAVE_SCHEMA_VERSION,
  )
  assert.deepEqual(result.document.currentRound.economyAudit, {
    initialMoney: document.currentRound.money,
    duesIncome: 0,
    stageRewardIncome: 0,
    recruitmentSpending: 0,
    legacyBaseline: true,
  })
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

  const result = migrateSaveDocument({
    ...document,
    schemaVersion: 1,
    currentRound,
  })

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

test('does not replace a present but invalid field while repairing', () => {
  const document = createValidSaveDocument()
  const result = validateSaveDocument(
    {
      ...document,
      currentRound: {
        ...document.currentRound,
        rosterCapacity: 'unlimited',
      },
    },
    VALIDATION_DEPENDENCIES,
  )

  assert.equal(result.ok, false)
  assert.ok(
    result.issues.some(
      ({ path }) => path === 'currentRound.rosterCapacity',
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
