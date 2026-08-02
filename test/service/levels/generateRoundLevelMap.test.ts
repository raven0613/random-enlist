import assert from 'node:assert/strict'
import test from 'node:test'
import {
  LEVEL_CONTENT,
} from '../../../src/configs/levels/levelContent.ts'
import {
  MONSTERS,
} from '../../../src/configs/combat/monsters.ts'
import {
  generateRoundLevelMap,
  generateRoundLevelMapRecord,
} from '../../../src/service/levels/generateRoundLevelMap.ts'
import {
  validateLevelContent,
} from '../../../src/service/levels/validateLevelContent.ts'
import type {
  LevelContentConfig,
  RouteTemplate,
} from '../../../src/service/levels/levelTypes.ts'

function createSequenceRandomSource(
  values: readonly number[],
): () => number {
  let index = 0

  return () => {
    const value = values[index % values.length]
    index += 1
    return value ?? 0
  }
}

test('accepts the configured level content', () => {
  assert.deepEqual(
    validateLevelContent({
      content: LEVEL_CONTENT,
      monsters: MONSTERS,
    }),
    {
      ok: true,
    },
  )
})

test('keeps player-facing stage descriptions observational and challenge tags internal', () => {
  const stageDescriptions = [
    ...LEVEL_CONTENT.stageBlueprints.map(
      ({ description }) => description,
    ),
    LEVEL_CONTENT.finalMission.stageDescription,
  ]
  const descriptions = [
    ...stageDescriptions,
    ...LEVEL_CONTENT.routeTemplates.flatMap(
      ({ nodes }) => nodes.map(({ description }) => description),
    ),
  ]

  assert.ok(descriptions.every(
    (description) =>
      !/考驗|課題|建議|需要/.test(description),
  ))
  assert.ok(stageDescriptions.every(
    (description) =>
      !/前排|後排|戰線|位置壓力|安全空間|共同推進|高機動/.test(
        description,
      ),
  ))
  assert.ok(LEVEL_CONTENT.stageBlueprints.every(
    ({ challengeTags }) => challengeTags.length > 0,
  ))
})

test('rejects invalid threat depth and per-stat role multipliers', () => {
  const finalRoute =
    LEVEL_CONTENT.routeTemplates.find(
      ({ difficulty }) => difficulty === 'final',
    )
  assert.ok(finalRoute)
  const invalidRoute: RouteTemplate = {
    ...finalRoute,
    nodes: finalRoute.nodes.map((node) =>
      node.id === finalRoute.bossNodeId
      && 'threatDepth' in node
        ? {
            ...node,
            threatDepth: -1,
          }
        : node
    ),
  }
  const invalidContent: LevelContentConfig = {
    ...LEVEL_CONTENT,
    difficultyModels: {
      ...LEVEL_CONTENT.difficultyModels,
      final: {
        ...LEVEL_CONTENT.difficultyModels.final,
        bossGuardStatMultipliers: {
          ...LEVEL_CONTENT.difficultyModels.final
            .bossGuardStatMultipliers,
          attack: 0,
        },
      },
    },
    routeTemplates: LEVEL_CONTENT.routeTemplates.map(
      (route) =>
        route.id === invalidRoute.id
          ? invalidRoute
          : route,
    ),
  }

  const result = validateLevelContent({
    content: invalidContent,
    monsters: MONSTERS,
  })

  assert.equal(result.ok, false)

  if (result.ok) {
    return
  }

  assert.ok(
    result.errors.some(
      (error) => error.includes('invalid threat depth'),
    ),
  )
  assert.ok(
    result.errors.some(
      (error) =>
        error.includes('invalid boss guard stat multiplier'),
    ),
  )
})

test('rejects a difficulty pool that cannot leave unselected content', () => {
  const difficulty = LEVEL_CONTENT.rules.difficultyOrder[0]
  assert.ok(difficulty)
  const allowedCount =
    LEVEL_CONTENT.rules.sideStageQuota[difficulty]
  let retainedDifficultyCount = 0
  const invalidBlueprints = LEVEL_CONTENT.stageBlueprints.filter(
    (blueprint) => {
      if (blueprint.difficulty !== difficulty) {
        return true
      }

      retainedDifficultyCount += 1
      return retainedDifficultyCount <= allowedCount
    },
  )
  const result = validateLevelContent({
    content: {
      ...LEVEL_CONTENT,
      stageBlueprints: invalidBlueprints,
    },
    monsters: MONSTERS,
  })

  assert.equal(result.ok, false)

  if (result.ok) {
    return
  }

  assert.ok(
    result.errors.some((error) => error.includes(difficulty)),
  )
})

test('generates the configured difficulty quota without duplicate stages', () => {
  const roundMap = generateRoundLevelMap({
    content: LEVEL_CONTENT,
    monsters: MONSTERS,
    randomSource: createSequenceRandomSource([
      0.03,
      0.71,
      0.21,
      0.89,
      0.42,
      0.64,
    ]),
  })

  assert.equal(
    roundMap.sideStages.length,
    LEVEL_CONTENT.rules.sideStageCount,
  )
  assert.equal(
    new Set(roundMap.sideStages.map(({ blueprintId }) => blueprintId))
      .size,
    roundMap.sideStages.length,
  )

  for (const difficulty of LEVEL_CONTENT.rules.difficultyOrder) {
    assert.equal(
      roundMap.sideStages.filter(
        (stage) => stage.difficulty === difficulty,
      ).length,
      LEVEL_CONTENT.rules.sideStageQuota[difficulty],
    )
  }
})

test('resolves every combat node and fixed boss before returning the map', () => {
  const roundMap = generateRoundLevelMap({
    content: LEVEL_CONTENT,
    monsters: MONSTERS,
    randomSource: createSequenceRandomSource([0.12, 0.86, 0.37]),
  })

  for (const stage of [
    ...roundMap.sideStages,
    roundMap.finalStage,
  ]) {
    const bossNode = stage.nodes.find(
      ({ id }) => id === stage.bossNodeId,
    )

    assert.equal(bossNode?.type, 'boss')

    for (const node of stage.nodes) {
      if (node.type !== 'combat' && node.type !== 'elite' && node.type !== 'boss') {
        continue
      }

      const enemies = node.encounter.waves.flatMap(
        (wave) => wave.enemies,
      )

      assert.ok(enemies.length > 0)
      assert.equal(
        new Set(enemies.map(({ instanceId }) => instanceId))
          .size,
        enemies.length,
      )

      for (const enemy of enemies) {
        assert.ok(
          MONSTERS.some(({ id }) => id === enemy.monsterId),
          `unknown generated monster ${enemy.monsterId}`,
        )
      }
    }
  }
})

test('binds every combat node including bosses to one authored encounter', () => {
  const owners = [
    ...LEVEL_CONTENT.stageBlueprints.map((blueprint) => ({
      id: blueprint.id,
      routeIds: blueprint.routeTemplateIds,
      nodeEncounters: blueprint.nodeEncounters,
    })),
    {
      id: LEVEL_CONTENT.finalMission.id,
      routeIds: [LEVEL_CONTENT.finalMission.routeTemplateId],
      nodeEncounters: LEVEL_CONTENT.finalMission.nodeEncounters,
    },
  ]

  assert.equal(LEVEL_CONTENT.encounterTemplates.length, 61)

  for (const owner of owners) {
    const route = LEVEL_CONTENT.routeTemplates.find(
      ({ id }) => owner.routeIds.includes(id),
    )
    assert.ok(route, `missing route for ${owner.id}`)

    const combatNodeIds = route.nodes.flatMap((node) =>
      node.type === 'combat'
      || node.type === 'elite'
      || node.type === 'boss'
        ? [node.id]
        : []
    )

    assert.deepEqual(
      owner.nodeEncounters.map(({ nodeId }) => nodeId).sort(),
      [...combatNodeIds].sort(),
    )
    assert.equal(
      new Set(
        owner.nodeEncounters.map(({ encounterTemplateId }) =>
          encounterTemplateId
        ),
      ).size,
      owner.nodeEncounters.length,
    )
  }
})

test('saves v2 wave and slot choices before resolving runtime combat', () => {
  const record = generateRoundLevelMapRecord({
    content: LEVEL_CONTENT,
    monsters: MONSTERS,
    randomSource: createSequenceRandomSource([0.12, 0.88, 0.4]),
  })
  const stages = [...record.sideStages, record.finalStage]

  assert.equal(record.rulesVersion, 'round-level-v2')

  for (const stage of stages) {
    const route = LEVEL_CONTENT.routeTemplates.find(
      ({ id }) => id === stage.routeTemplateId,
    )
    assert.ok(route)
    const expectedNodeIds = route.nodes.flatMap((node) =>
      node.type === 'combat'
      || node.type === 'elite'
      || node.type === 'boss'
        ? [node.id]
        : []
    )

    assert.deepEqual(
      stage.encounters.map(({ nodeId }) => nodeId),
      expectedNodeIds,
    )

    for (const encounter of stage.encounters) {
      assert.ok(encounter.waves.length > 0)
      assert.equal(
        new Set(encounter.waves.map(({ waveId }) => waveId)).size,
        encounter.waves.length,
      )
      for (const wave of encounter.waves) {
        assert.ok(wave.slots.length > 0)
        assert.equal(
          new Set(wave.slots.map(({ slotId }) => slotId)).size,
          wave.slots.length,
        )
      }
      assert.equal('monsterIds' in encounter, false)
    }
  }
})

test('keeps required encounter roles while allowing only authored optional slots', () => {
  const template = LEVEL_CONTENT.encounterTemplates.find(
    ({ id }) => id === 'goblin_graveyard:inner-line',
  )
  assert.ok(template)

  if (!template) {
    return
  }

  const requiredSlotIds = template.waves.flatMap((wave) =>
    wave.slots.filter(({ required }) => required).map(({ id }) => id)
  )
  const lowRoll = generateRoundLevelMapRecord({
    content: LEVEL_CONTENT,
    monsters: MONSTERS,
    randomSource: () => 0,
  })
  const highRoll = generateRoundLevelMapRecord({
    content: LEVEL_CONTENT,
    monsters: MONSTERS,
    randomSource: () => 0.999,
  })
  const findEncounter = (record: typeof lowRoll) =>
    [...record.sideStages, record.finalStage]
      .flatMap(({ encounters }) => encounters)
      .find(({ encounterTemplateId }) =>
        encounterTemplateId === template.id
      )
  const lowEncounter = findEncounter(lowRoll)
  const highEncounter = findEncounter(highRoll)

  assert.ok(lowEncounter)
  assert.ok(highEncounter)

  for (const encounter of [lowEncounter, highEncounter]) {
    const savedSlotIds = encounter.waves.flatMap((wave) =>
      wave.slots.map(({ slotId }) => slotId)
    )
    assert.ok(requiredSlotIds.every((id) => savedSlotIds.includes(id)))
  }
})

test('applies profile growth and slot rank instead of buffing an entire elite node', () => {
  const roundMap = generateRoundLevelMap({
    content: LEVEL_CONTENT,
    monsters: MONSTERS,
    randomSource: () => 0,
  })
  const skeleton = roundMap.sideStages.find(
    ({ blueprintId }) => blueprintId === 'skeleton_forest',
  )
  assert.ok(skeleton)
  const eliteNode = skeleton.nodes.find(
    ({ id }) => id === 'danger-path',
  )
  assert.equal(eliteNode?.type, 'elite')

  if (eliteNode?.type !== 'elite') {
    return
  }

  const bones = eliteNode.encounter.waves.flatMap(({ enemies }) =>
    enemies.filter(({ monsterId }) => monsterId === 'bone_guard')
  )
  assert.ok(bones.length >= 2)
  assert.ok(
    new Set(bones.map(({ statMultipliers }) =>
      statMultipliers.health
    )).size > 1,
  )

  const mookGrowth = LEVEL_CONTENT.difficultyModels.low
    .growthProfiles.mook.depthStatMultipliers
  assert.equal(mookGrowth.health, 0)
  assert.equal(mookGrowth.defense, 0)
  assert.ok(mookGrowth.attack > 0)
})

test('uses deterministic generation for identical random input', () => {
  const values = [0.08, 0.92, 0.31, 0.55, 0.74]
  const firstMap = generateRoundLevelMap({
    content: LEVEL_CONTENT,
    monsters: MONSTERS,
    randomSource: createSequenceRandomSource(values),
  })
  const secondMap = generateRoundLevelMap({
    content: LEVEL_CONTENT,
    monsters: MONSTERS,
    randomSource: createSequenceRandomSource(values),
  })

  assert.deepEqual(secondMap, firstMap)
})

test('can produce a different six-stage selection from a different random input', () => {
  const firstMap = generateRoundLevelMap({
    content: LEVEL_CONTENT,
    monsters: MONSTERS,
    randomSource: createSequenceRandomSource([0.01, 0.11, 0.21]),
  })
  const secondMap = generateRoundLevelMap({
    content: LEVEL_CONTENT,
    monsters: MONSTERS,
    randomSource: createSequenceRandomSource([0.99, 0.89, 0.79]),
  })

  assert.notDeepEqual(
    secondMap.sideStages.map(({ blueprintId }) => blueprintId),
    firstMap.sideStages.map(({ blueprintId }) => blueprintId),
  )
})
