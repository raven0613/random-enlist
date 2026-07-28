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

test('accepts the configured first-version level content', () => {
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
