import assert from 'node:assert/strict'
import test from 'node:test'
import {
  FORMATION_CONFIG,
} from '../../../src/configs/combat/formationConfig.ts'
import {
  getFormationPreviewPositionX,
} from '../../../src/components/formation/formationPreviewPosition.ts'

const TRACK_LEFT = 100
const TRACK_WIDTH = 400

test('maps preparation preview pointer positions into formation coordinates', () => {
  assert.equal(
    getFormationPreviewPositionX({
      clientX: TRACK_LEFT,
      config: FORMATION_CONFIG,
      trackLeft: TRACK_LEFT,
      trackWidth: TRACK_WIDTH,
    }),
    FORMATION_CONFIG.minimumPositionX,
  )
  assert.equal(
    getFormationPreviewPositionX({
      clientX: TRACK_LEFT + TRACK_WIDTH,
      config: FORMATION_CONFIG,
      trackLeft: TRACK_LEFT,
      trackWidth: TRACK_WIDTH,
    }),
    FORMATION_CONFIG.maximumPositionX,
  )
})

test('clamps preview pointer positions and rejects an empty track', () => {
  assert.equal(
    getFormationPreviewPositionX({
      clientX: TRACK_LEFT - TRACK_WIDTH,
      config: FORMATION_CONFIG,
      trackLeft: TRACK_LEFT,
      trackWidth: TRACK_WIDTH,
    }),
    FORMATION_CONFIG.minimumPositionX,
  )
  assert.equal(
    getFormationPreviewPositionX({
      clientX: TRACK_LEFT + TRACK_WIDTH * 2,
      config: FORMATION_CONFIG,
      trackLeft: TRACK_LEFT,
      trackWidth: TRACK_WIDTH,
    }),
    FORMATION_CONFIG.maximumPositionX,
  )
  assert.equal(
    getFormationPreviewPositionX({
      clientX: TRACK_LEFT,
      config: FORMATION_CONFIG,
      trackLeft: TRACK_LEFT,
      trackWidth: 0,
    }),
    null,
  )
})
