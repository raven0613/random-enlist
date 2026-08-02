import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  ROUND_LEVEL_V1_CONTENT,
} from '../../../src/configs/levels/legacy/roundLevelV1Content.ts'
import {
  mapDefensePlayerPositionToBattlefield,
  mapFormationPositionToBattlefield,
} from '../../../src/service/combat/battle/mapFormationPosition.ts'
import {
  LEGACY_ENCOUNTER_WAVE_ID,
} from '../../../src/service/levels/legacy/legacyEncounterRecord.ts'
import type {
  LegacyFinalMissionConfig,
  LegacyLevelStageBlueprint,
} from '../../../src/service/levels/legacy/legacyLevelTypes.ts'
import {
  validateSaveDocument,
} from '../../../src/service/save/validation/validateSaveDocument.ts'
import {
  createRoundStoreHydrationData,
} from '../../../src/store/save/roundSaveData.ts'
import {
  createValidSaveDocument,
  SAVE_VALIDATION_DEPENDENCIES,
} from './saveDocumentTestFactory.ts'

function createLegacyStageRecord(
  definition:
    | LegacyLevelStageBlueprint
    | LegacyFinalMissionConfig,
) {
  const routeId = 'routeTemplateIds' in definition
    ? definition.routeTemplateIds[0]
    : definition.routeTemplateId
  const route = ROUND_LEVEL_V1_CONTENT.routeTemplates.find(
    ({ id }) => id === routeId,
  )
  assert.ok(route)

  return {
    blueprintId: definition.id,
    routeTemplateId: route.id,
    encounters: route.nodes.flatMap((node) => {
      if (node.type !== 'combat' && node.type !== 'elite') {
        return []
      }

      const templateId = definition.encounterTemplateIds.at(-1)
      const template = ROUND_LEVEL_V1_CONTENT.encounterTemplates.find(
        ({ id }) => id === templateId,
      )
      assert.ok(template)

      return [{
        nodeId: node.id,
        encounterTemplateId: template.id,
        monsterIds: template.slots.map(
          ({ monsterIds }) => monsterIds.at(-1),
        ),
        rewardOptionIds:
          ROUND_LEVEL_V1_CONTENT.expeditionAbilities
            .slice(0, ROUND_LEVEL_V1_CONTENT.rules.rewardChoiceCount)
            .map(({ id }) => id),
      }]
    }),
  }
}

function createSchemaFourLegacyDocument() {
  const document = createValidSaveDocument()
  const sideStages = ROUND_LEVEL_V1_CONTENT.rules.difficultyOrder
    .flatMap((difficulty) =>
      ROUND_LEVEL_V1_CONTENT.stageBlueprints
        .filter((stage) => stage.difficulty === difficulty)
        .slice(
          0,
          ROUND_LEVEL_V1_CONTENT.rules.sideStageQuota[difficulty],
        )
    )
  const firstStage = sideStages[0]
  assert.ok(firstStage)
  const firstRoute = ROUND_LEVEL_V1_CONTENT.routeTemplates.find(
    ({ id }) => id === firstStage.routeTemplateIds[0],
  )
  assert.ok(firstRoute)
  const formationPositionX = 0.73

  return {
    expectedFirstStage: firstStage,
    formationPositionX,
    document: {
      ...document,
      schemaVersion: 4,
      currentRound: {
        ...document.currentRound,
        currentFormation: {
          ...document.currentRound.currentFormation,
          slots: document.currentRound.currentFormation.slots.map(
            (slot, index) => ({
              ...slot,
              positionX: index === 0
                ? formationPositionX
                : slot.positionX,
            }),
          ),
        },
        roundMap: {
          rulesVersion: ROUND_LEVEL_V1_CONTENT.rules.rulesVersion,
          sideStages: sideStages.map(createLegacyStageRecord),
          finalStage: createLegacyStageRecord(
            ROUND_LEVEL_V1_CONTENT.finalMission,
          ),
        },
        activeExpedition: {
          status: 'exploring',
          stageId: `stage:${firstStage.id}`,
          currentNodeId: firstRoute.entryNodeId,
          completedNodeIds: [],
          abilityIds: [],
        },
      },
    } as unknown,
  }
}

function createExpandedLegacyStage(
  stage: ReturnType<typeof createLegacyStageRecord>,
  definition:
    | LegacyLevelStageBlueprint
    | LegacyFinalMissionConfig,
) {
  const route = ROUND_LEVEL_V1_CONTENT.routeTemplates.find(
    ({ id }) => id === stage.routeTemplateId,
  )
  assert.ok(route)

  return {
    blueprintId: stage.blueprintId,
    routeTemplateId: stage.routeTemplateId,
    nodes: route.nodes.map((node) => {
      if (node.type === 'event' || node.type === 'treasure') {
        return { ...node }
      }

      if (node.type === 'boss') {
        return {
          ...node,
          encounterTemplateId: null,
          encounter: {
            enemies: [
              definition.bossMonsterId,
              ...definition.bossGuardMonsterIds,
            ].map((monsterId) => ({ monsterId })),
          },
          rewardOptionIds: [],
        }
      }

      const encounter = stage.encounters.find(
        ({ nodeId }) => nodeId === node.id,
      )
      assert.ok(encounter)

      return {
        ...node,
        encounterTemplateId: encounter.encounterTemplateId,
        encounter: {
          enemies: encounter.monsterIds.map(
            (monsterId) => ({ monsterId }),
          ),
        },
        rewardOptionIds: encounter.rewardOptionIds,
      }
    }),
  }
}

function createSchemaThreeExpandedLegacyDocument() {
  const fixture = createSchemaFourLegacyDocument()
  const document = fixture.document as {
    schemaVersion: number
    currentRound: {
      roundMap: {
        rulesVersion: string
        sideStages: ReturnType<typeof createLegacyStageRecord>[]
        finalStage: ReturnType<typeof createLegacyStageRecord>
      }
    }
  }
  const sideDefinitions = document.currentRound.roundMap.sideStages.map(
    ({ blueprintId }) => {
      const definition = ROUND_LEVEL_V1_CONTENT.stageBlueprints.find(
        ({ id }) => id === blueprintId,
      )
      assert.ok(definition)
      return definition
    },
  )
  const firstMonsterIds = document.currentRound.roundMap.sideStages[0]
    ?.encounters[0]?.monsterIds
  assert.ok(firstMonsterIds)
  document.schemaVersion = 3
  document.currentRound.roundMap = {
    rulesVersion: ROUND_LEVEL_V1_CONTENT.rules.rulesVersion,
    sideStages: document.currentRound.roundMap.sideStages.map(
      (stage, index) =>
        createExpandedLegacyStage(stage, sideDefinitions[index]!),
    ),
    finalStage: createExpandedLegacyStage(
      document.currentRound.roundMap.finalStage,
      ROUND_LEVEL_V1_CONTENT.finalMission,
    ),
  } as unknown as typeof document.currentRound.roundMap

  return { document, firstMonsterIds }
}

test('migrates each v1 encounter into one stable legacy wave without rerolling monsters', () => {
  const { document } = createSchemaFourLegacyDocument()
  const rawDocument = document as {
    currentRound: {
      roundMap: {
        sideStages: Array<{
          encounters: Array<{ monsterIds: string[] }>
        }>
      }
    }
  }
  const expectedMonsterIds = rawDocument.currentRound.roundMap
    .sideStages[0]?.encounters[0]?.monsterIds
  assert.ok(expectedMonsterIds)

  const validation = validateSaveDocument(
    document,
    SAVE_VALIDATION_DEPENDENCIES,
  )
  assert.equal(validation.ok, true)

  if (!validation.ok) {
    return
  }

  const stage = validation.document.currentRound.roundMap.sideStages[0]
  const encounter = stage?.encounters[0]
  assert.ok(stage)
  assert.ok(encounter)
  assert.equal(encounter.waves.length, 1)
  assert.equal(encounter.waves[0]?.waveId, LEGACY_ENCOUNTER_WAVE_ID)
  assert.deepEqual(
    encounter.waves[0]?.slots.map(({ monsterId }) => monsterId),
    expectedMonsterIds,
  )
  assert.equal(
    validation.document.currentRound.activeExpedition
      ?.pendingLootMoney,
    0,
  )
})

test('hydrates v1 routes, positions, scaling, and bosses from archived content', () => {
  const { document, expectedFirstStage } =
    createSchemaFourLegacyDocument()
  const validation = validateSaveDocument(
    document,
    SAVE_VALIDATION_DEPENDENCIES,
  )
  assert.equal(validation.ok, true)

  if (!validation.ok) {
    return
  }

  const hydration = createRoundStoreHydrationData({
    champion: validation.document.champion,
    currentRound: validation.document.currentRound,
    dependencies: SAVE_VALIDATION_DEPENDENCIES,
  })
  const stage = hydration.roundMap.sideStages[0]
  assert.ok(stage)
  assert.equal(stage.displayName, expectedFirstStage.displayName)
  assert.equal(
    hydration.roundMap.rulesVersion,
    ROUND_LEVEL_V1_CONTENT.rules.rulesVersion,
  )
  const firstCombatNode = stage.nodes.find(
    ({ type }) => type === 'combat' || type === 'elite',
  )
  assert.ok(
    firstCombatNode
    && (firstCombatNode.type === 'combat'
      || firstCombatNode.type === 'elite'),
  )

  if (
    !firstCombatNode
    || firstCombatNode.type === 'event'
    || firstCombatNode.type === 'treasure'
  ) {
    return
  }

  const legacyTemplate = ROUND_LEVEL_V1_CONTENT.encounterTemplates.find(
    ({ id }) => id === firstCombatNode.encounterTemplateId,
  )
  assert.ok(legacyTemplate)
  assert.equal(firstCombatNode.encounter.waves.length, 1)
  assert.equal(
    firstCombatNode.encounter.waves[0]?.arrivalTimeSeconds,
    0,
  )
  assert.deepEqual(
    firstCombatNode.encounter.waves[0]?.enemies.map(
      ({ positionRatio }) => positionRatio,
    ),
    legacyTemplate.slots.map(({ positionRatio }) => positionRatio),
  )

  const firstEnemy = firstCombatNode.encounter.waves[0]?.enemies[0]
  const difficulty = ROUND_LEVEL_V1_CONTENT
    .difficultyModels[stage.difficulty]
  const route = ROUND_LEVEL_V1_CONTENT.routeTemplates.find(
    ({ id }) => id === stage.routeTemplateId,
  )
  const routeNode = route?.nodes.find(
    ({ id }) => id === firstCombatNode.id,
  )
  assert.ok(firstEnemy)
  assert.ok(routeNode && 'threatDepth' in routeNode)

  if (!firstEnemy || !routeNode || !('threatDepth' in routeNode)) {
    return
  }

  assert.equal(
    firstEnemy.statMultipliers?.health,
    difficulty.baseStatMultipliers.health
      + difficulty.depthStatMultipliers.health
        * routeNode.threatDepth
      + (
        firstCombatNode.type === 'elite'
          ? difficulty.eliteStatBonuses.health
          : 0
      ),
  )

  const bossNode = stage.nodes.find(({ type }) => type === 'boss')
  assert.ok(bossNode?.type === 'boss')
  assert.deepEqual(
    bossNode?.type === 'boss'
      ? bossNode.encounter.waves[0]?.enemies.map(
          ({ monsterId }) => monsterId,
        )
      : [],
    [
      expectedFirstStage.bossMonsterId,
      ...expectedFirstStage.bossGuardMonsterIds,
    ],
  )
})

test('migrates an expanded schema three v1 map without replacing its encounter', () => {
  const { document, firstMonsterIds } =
    createSchemaThreeExpandedLegacyDocument()
  const validation = validateSaveDocument(
    document,
    SAVE_VALIDATION_DEPENDENCIES,
  )
  assert.equal(validation.ok, true)

  if (!validation.ok) {
    return
  }

  const encounter = validation.document.currentRound.roundMap
    .sideStages[0]?.encounters[0]
  assert.ok(encounter)
  assert.deepEqual(
    encounter.waves[0]?.slots.map(({ monsterId }) => monsterId),
    firstMonsterIds,
  )
  assert.equal(encounter.waves.length, 1)
  assert.equal(encounter.waves[0]?.waveId, LEGACY_ENCOUNTER_WAVE_ID)
})

test('keeps formation save coordinates unchanged and maps them per battle mode', () => {
  const { document, formationPositionX } =
    createSchemaFourLegacyDocument()
  const validation = validateSaveDocument(
    document,
    SAVE_VALIDATION_DEPENDENCIES,
  )
  assert.equal(validation.ok, true)

  if (!validation.ok) {
    return
  }

  const savedSlot = validation.document.currentRound
    .currentFormation.slots[0]
  assert.ok(savedSlot)
  assert.deepEqual(
    Object.keys(savedSlot).sort(),
    ['characterId', 'positionX'],
  )
  assert.equal(savedSlot.positionX, formationPositionX)

  const hydration = createRoundStoreHydrationData({
    champion: validation.document.champion,
    currentRound: validation.document.currentRound,
    dependencies: SAVE_VALIDATION_DEPENDENCIES,
  })
  assert.equal(
    hydration.currentFormation.slots[0]?.positionX,
    formationPositionX,
  )

  const defensePosition = mapDefensePlayerPositionToBattlefield(
    formationPositionX,
    BATTLE_CONFIG.defaultPlayerUnitWidth,
    BATTLE_CONFIG,
  )
  const championPosition = mapFormationPositionToBattlefield(
    formationPositionX,
    'player',
    BATTLE_CONFIG,
  )
  assert.notEqual(defensePosition, championPosition)
  assert.equal(savedSlot.positionX, formationPositionX)
})
