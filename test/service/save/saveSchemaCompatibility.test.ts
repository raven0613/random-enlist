import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createBattleSetup,
} from '../../../src/service/combat/battle/createBattleSetup.ts'
import {
  validateSaveDocument,
} from '../../../src/service/save/validation/validateSaveDocument.ts'
import {
  createSaveDocument,
} from '../../../src/service/save/createSaveDocument.ts'
import {
  createRoundSaveData,
  createRoundStoreHydrationData,
} from '../../../src/store/save/roundSaveData.ts'
import {
  createTestRoundStore,
} from '../../store/roundStoreTestFactory.ts'
import {
  createValidSaveDocument,
  SAVE_VALIDATION_DEPENDENCIES,
} from './saveDocumentTestFactory.ts'

function hasOwn(value: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key)
}

test('writes schema three with only normalized save authorities', () => {
  const store = createTestRoundStore()
  assert.deepEqual(store.getState().openRecruitment(), {
    ok: true,
  })
  const document = createSaveDocument({
    champion: store.getState().champion,
    createdAtEpochMilliseconds: 1,
    currentRound: createRoundSaveData(store.getState()),
    gameVersion: 'test',
    revision: 0,
    saveId: 'normalized-save',
    savedAtEpochMilliseconds: 1,
  })
  const round = document.currentRound
  const firstCandidate = round.recruitmentPhase.status
      === 'choosing_replacement'
    || round.recruitmentPhase.status === 'choosing_candidate'
      ? round.recruitmentPhase.batch.candidates[0]
      : null
  const firstSlot = round.currentFormation.slots[0]
  const firstEnemy = round.roundMap.sideStages
    .flatMap(({ nodes }) => nodes)
    .flatMap(({ encounter }) => encounter?.enemies ?? [])[0]

  assert.equal(document.schemaVersion, 3)
  assert.equal(hasOwn(document, 'contentVersions'), false)
  assert.equal(hasOwn(round, 'economyAudit'), false)
  assert.equal(hasOwn(round, 'battleStatus'), false)
  assert.equal(hasOwn(round, 'battleOutcome'), false)
  assert.equal(hasOwn(round, 'battleSession'), false)
  assert.equal(hasOwn(round, 'selectedStageId'), false)
  assert.equal(hasOwn(round, 'isFinalStageUnlocked'), false)
  assert.equal(hasOwn(round, 'isFinalMissionCompleted'), false)
  assert.equal(hasOwn(round.roundMap, 'finalMissionId'), false)
  assert.equal(firstSlot && hasOwn(firstSlot, 'slotId'), false)
  assert.equal(
    firstCandidate && hasOwn(firstCandidate, 'status'),
    false,
  )
  assert.equal(
    firstCandidate
      && hasOwn(firstCandidate, 'recruitedAtRoundSeconds'),
    false,
  )
  assert.equal(
    firstEnemy && hasOwn(firstEnemy, 'statMultiplier'),
    false,
  )
})

test('migrates a schema two battle missing rarity without blocking', () => {
  const document = createValidSaveDocument()
  const round = document.currentRound
  const legacyRound = {
    ...round,
  } as Record<string, unknown>
  delete legacyRound.battle
  const stage = round.roundMap.sideStages[0]
  const node = stage?.nodes.find(
    ({ type }) =>
      type === 'combat'
      || type === 'elite'
      || type === 'boss',
  )

  assert.ok(stage)
  assert.ok(node?.encounter)
  const character = round.roster[0]
  assert.ok(character)

  if (!stage || !node?.encounter || !character) {
    return
  }

  const assignedFormation = {
    ...round.currentFormation,
    slots: round.currentFormation.slots.map((slot, index) =>
      index === 0
        ? {
            ...slot,
            characterId: character.id,
          }
        : slot,
    ),
  }
  const setupWithoutRarity = JSON.parse(JSON.stringify(
    createBattleSetup({
      battleConfig: SAVE_VALIDATION_DEPENDENCIES.battleConfig,
      encounter: node.encounter,
      formation: {
        ...assignedFormation,
        slots: assignedFormation.slots.map((slot, index) => ({
          ...slot,
          slotId: `legacy-slot-${index}`,
        })),
      },
      monsters: SAVE_VALIDATION_DEPENDENCIES.monsters,
      roster: round.roster,
    }),
    (key, value) => key === 'rarity' ? undefined : value,
  )) as unknown
  const legacyDocument = {
    ...document,
    schemaVersion: 2,
    contentVersions: {
      levelRulesVersion: round.roundMap.rulesVersion,
      championRulesVersion: document.champion.rulesVersion,
    },
    currentRound: {
      ...legacyRound,
      currentFormation: assignedFormation,
      economyAudit: {
        initialMoney: round.money,
        duesIncome: 0,
        stageRewardIncome: 0,
        recruitmentSpending: 0,
        legacyBaseline: true,
      },
      battleStatus: 'fighting',
      battleOutcome: null,
      battleSession: {
        kind: 'encounter',
        setup: setupWithoutRarity,
        stageId: stage.id,
        nodeId: node.id,
      },
      selectedStageId: stage.id,
      isFinalStageUnlocked: false,
      isFinalMissionCompleted: false,
    },
  }

  const result = validateSaveDocument(
    legacyDocument,
    SAVE_VALIDATION_DEPENDENCIES,
  )

  assert.equal(result.ok, true)

  if (!result.ok) {
    return
  }

  assert.equal(result.document.schemaVersion, 3)
  assert.deepEqual(result.document.currentRound.battle, {
    status: 'fighting',
    session: {
      kind: 'encounter',
      stageId: stage.id,
      nodeId: node.id,
    },
  })
  assert.equal(
    hasOwn(result.document.currentRound.battle, 'setup'),
    false,
  )
  const hydration = createRoundStoreHydrationData({
    champion: result.document.champion,
    currentRound: result.document.currentRound,
    dependencies: SAVE_VALIDATION_DEPENDENCIES,
  })
  const hydratedCharacter =
    hydration.battleSession?.setup.teams.player[0]

  assert.equal(hydratedCharacter?.sourceId, character.id)
  assert.equal(hydratedCharacter?.rarity, character.rarity)
})

test('does not reject an old save when current configs change', () => {
  const document = createValidSaveDocument()
  const result = validateSaveDocument(
    document,
    {
      ...SAVE_VALIDATION_DEPENDENCIES,
      characterGenerationConfig: {
        ...SAVE_VALIDATION_DEPENDENCIES
          .characterGenerationConfig,
        fixedMovementSpeed:
          SAVE_VALIDATION_DEPENDENCIES
            .characterGenerationConfig.fixedMovementSpeed + 1,
      },
      championConfig: {
        ...SAVE_VALIDATION_DEPENDENCIES.championConfig,
        rulesVersion:
          SAVE_VALIDATION_DEPENDENCIES
            .championConfig.rulesVersion + 1,
      },
      formationConfig: {
        ...SAVE_VALIDATION_DEPENDENCIES.formationConfig,
        maxPlayerFormationSize:
          SAVE_VALIDATION_DEPENDENCIES
            .formationConfig.maxPlayerFormationSize + 1,
      },
      monsters: SAVE_VALIDATION_DEPENDENCIES.monsters.map(
        (monster) => ({
          ...monster,
          unitWidth: monster.unitWidth + 1,
          stats: {
            ...monster.stats,
            health: monster.stats.health + 1,
          },
        }),
      ),
      recruitmentConfig: {
        ...SAVE_VALIDATION_DEPENDENCIES.recruitmentConfig,
        candidatesPerBatch:
          SAVE_VALIDATION_DEPENDENCIES
            .recruitmentConfig.candidatesPerBatch + 1,
      },
    },
  )

  assert.equal(result.ok, true)
})

test('repairs a present field with a safely replaceable type', () => {
  const document = createValidSaveDocument()
  const result = validateSaveDocument(
    {
      ...document,
      currentRound: {
        ...document.currentRound,
        rosterCapacity: 'unlimited',
      },
    },
    SAVE_VALIDATION_DEPENDENCIES,
  )

  assert.equal(result.ok, true)

  if (!result.ok) {
    return
  }

  assert.equal(
    result.document.currentRound.rosterCapacity,
    SAVE_VALIDATION_DEPENDENCIES
      .recruitmentConfig.initialRosterCapacity,
  )
  assert.ok(
    result.repairs.some(
      ({ path }) => path === 'currentRound.rosterCapacity',
    ),
  )
})

test('repairs missing fields inside saved snapshots before hydration', () => {
  const document = createValidSaveDocument()
  const rawDocument = JSON.parse(
    JSON.stringify(document),
  ) as {
    currentRound: {
      roster: Array<Record<string, unknown>>
      roundMap: {
        sideStages: Array<{
          nodes: Array<Record<string, unknown>>
        }>
      }
    }
  }
  const character = rawDocument.currentRound.roster[0]
  const node =
    rawDocument.currentRound.roundMap.sideStages[0]?.nodes[0]

  assert.ok(character)
  assert.ok(node)

  if (!character || !node) {
    return
  }

  delete character.rarity
  delete node.nextNodeIds

  const result = validateSaveDocument(
    rawDocument,
    SAVE_VALIDATION_DEPENDENCIES,
  )

  assert.equal(result.ok, true)

  if (!result.ok) {
    return
  }

  assert.equal(result.document.currentRound.roster[0]?.rarity, 'R')
  assert.deepEqual(
    result.document.currentRound.roundMap
      .sideStages[0]?.nodes[0]?.nextNodeIds,
    [],
  )
  assert.doesNotThrow(() => {
    createRoundStoreHydrationData({
      champion: result.document.champion,
      currentRound: result.document.currentRound,
      dependencies: SAVE_VALIDATION_DEPENDENCIES,
    })
  })
  assert.ok(
    result.repairs.some(
      ({ path }) =>
        path === 'currentRound.roster[0].rarity',
    ),
  )
  assert.ok(
    result.repairs.some(
      ({ path }) =>
        path
          === 'currentRound.roundMap.sideStages[0]'
            + '.nodes[0].nextNodeIds',
    ),
  )
})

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

test('uses money as authority when a schema two audit disagrees', () => {
  const document = createValidSaveDocument()
  const editedMoney = document.currentRound.money + 123
  const result = validateSaveDocument(
    {
      ...document,
      schemaVersion: 2,
      contentVersions: {
        levelRulesVersion:
          document.currentRound.roundMap.rulesVersion,
        championRulesVersion: document.champion.rulesVersion,
      },
      currentRound: {
        ...document.currentRound,
        money: editedMoney,
        economyAudit: {
          initialMoney: 0,
          duesIncome: 0,
          stageRewardIncome: 0,
          recruitmentSpending: 0,
        },
      },
    },
    SAVE_VALIDATION_DEPENDENCIES,
  )

  assert.equal(result.ok, true)

  if (!result.ok) {
    return
  }

  assert.equal(result.document.currentRound.money, editedMoney)
  assert.equal(
    hasOwn(result.document.currentRound, 'economyAudit'),
    false,
  )
})

test('still blocks clearly impossible negative values', () => {
  const document = createValidSaveDocument()
  const character = document.currentRound.roster[0]

  assert.ok(character)

  if (!character) {
    return
  }

  const result = validateSaveDocument(
    {
      ...document,
      currentRound: {
        ...document.currentRound,
        money: -1,
        roster: [{
          ...character,
          stats: {
            ...character.stats,
            health: -1,
          },
        }],
      },
    },
    SAVE_VALIDATION_DEPENDENCIES,
  )

  assert.equal(result.ok, false)
  assert.ok(
    result.issues.some(
      ({ path }) => path === 'currentRound.money',
    ),
  )
  assert.ok(
    result.issues.some(
      ({ path }) =>
        path === 'currentRound.roster[0].stats.health',
    ),
  )
})
