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

      assert.ok(node.encounter.enemies.length > 0)
      assert.equal(
        new Set(node.encounter.enemies.map(({ instanceId }) => instanceId))
          .size,
        node.encounter.enemies.length,
      )

      for (const enemy of node.encounter.enemies) {
        assert.ok(
          MONSTERS.some(({ id }) => id === enemy.monsterId),
          `unknown generated monster ${enemy.monsterId}`,
        )
      }
    }
  }
})

test('uses explicit threat depth and separate boss role stat multipliers', () => {
  const finalRoute =
    LEVEL_CONTENT.routeTemplates.find(
      ({ difficulty }) => difficulty === 'final',
    )
  const bossRouteNode = finalRoute?.nodes.find(
    ({ id }) => id === finalRoute.bossNodeId,
  )

  assert.ok(
    bossRouteNode
    && 'threatDepth' in bossRouteNode,
  )

  if (
    !bossRouteNode
    || !('threatDepth' in bossRouteNode)
  ) {
    return
  }

  const reorderedFinalRoute: RouteTemplate = {
    ...finalRoute,
    nodes: [
      bossRouteNode,
      ...finalRoute.nodes.filter(
        ({ id }) => id !== bossRouteNode.id,
      ),
    ],
  }
  const content: LevelContentConfig = {
    ...LEVEL_CONTENT,
    routeTemplates: LEVEL_CONTENT.routeTemplates.map(
      (route) =>
        route.id === reorderedFinalRoute.id
          ? reorderedFinalRoute
          : route,
    ),
  }
  const roundMap = generateRoundLevelMap({
    content,
    monsters: MONSTERS,
    randomSource: () => 0,
  })
  const bossNode = roundMap.finalStage.nodes.find(
    ({ id }) => id === roundMap.finalStage.bossNodeId,
  )

  assert.equal(bossNode?.type, 'boss')

  if (bossNode?.type !== 'boss') {
    return
  }

  const difficulty = LEVEL_CONTENT.difficultyModels.final
  const expectedBase = {
    health:
      difficulty.baseStatMultipliers.health
      + difficulty.depthStatMultipliers.health
        * bossRouteNode.threatDepth,
    attack:
      difficulty.baseStatMultipliers.attack
      + difficulty.depthStatMultipliers.attack
        * bossRouteNode.threatDepth,
    defense:
      difficulty.baseStatMultipliers.defense
      + difficulty.depthStatMultipliers.defense
        * bossRouteNode.threatDepth,
  }
  const boss = bossNode.encounter.enemies[0]
  const guard = bossNode.encounter.enemies[1]

  assert.ok(boss?.statMultipliers)
  assert.ok(guard?.statMultipliers)

  for (const statName of [
    'health',
    'attack',
    'defense',
  ] as const) {
    assert.equal(
      boss.statMultipliers[statName],
      expectedBase[statName]
        * difficulty.bossStatMultipliers[statName],
    )
    assert.equal(
      guard.statMultipliers[statName],
      expectedBase[statName]
        * difficulty.bossGuardStatMultipliers[statName],
    )
  }

  assert.equal(boss.statMultiplier, undefined)
  assert.equal(guard.statMultiplier, undefined)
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
