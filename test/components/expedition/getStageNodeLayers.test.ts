import assert from 'node:assert/strict'
import test from 'node:test'
import {
  LEVEL_CONTENT,
} from '../../../src/configs/levels/levelContent.ts'
import {
  MONSTERS,
} from '../../../src/configs/combat/monsters.ts'
import {
  getStageNodeLayers,
} from '../../../src/components/expedition/getStageNodeLayers.ts'
import {
  generateRoundLevelMap,
} from '../../../src/service/levels/generateRoundLevelMap.ts'

test('places branch choices in one layer and their merge in a later layer', () => {
  const roundMap = generateRoundLevelMap({
    content: LEVEL_CONTENT,
    monsters: MONSTERS,
    randomSource: () => 0,
  })
  const stage = roundMap.sideStages[0]
  assert.ok(stage)
  const layers = getStageNodeLayers(stage)
  const branchLayerIndex = layers.findIndex(
    (layer) => layer.length > 1,
  )

  assert.ok(branchLayerIndex >= 0)
  assert.ok(
    layers.slice(branchLayerIndex + 1).some(
      (layer) => layer.length === 1,
    ),
  )
})
