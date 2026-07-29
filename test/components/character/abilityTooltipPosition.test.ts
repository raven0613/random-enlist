import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getAbilityTooltipPosition,
} from '../../../src/components/character/abilityTooltipPosition.ts'

test('centers the tooltip above its trigger when space is available', () => {
  const position = getAbilityTooltipPosition({
    tooltipHeight: 80,
    tooltipWidth: 200,
    triggerBounds: {
      bottom: 240,
      height: 40,
      left: 300,
      right: 340,
      top: 200,
      width: 40,
    },
    viewportHeight: 600,
    viewportWidth: 800,
  })

  assert.deepEqual(position, {
    left: 220,
    placement: 'above',
    top: 112,
  })
})

test('places the tooltip below its trigger when the upper edge would be clipped', () => {
  const position = getAbilityTooltipPosition({
    tooltipHeight: 90,
    tooltipWidth: 200,
    triggerBounds: {
      bottom: 58,
      height: 40,
      left: 300,
      right: 340,
      top: 18,
      width: 40,
    },
    viewportHeight: 600,
    viewportWidth: 800,
  })

  assert.deepEqual(position, {
    left: 220,
    placement: 'below',
    top: 66,
  })
})

test('keeps the tooltip inside both horizontal viewport edges', () => {
  const commonInput = {
    tooltipHeight: 80,
    tooltipWidth: 240,
    viewportHeight: 600,
    viewportWidth: 320,
  } as const
  const leftPosition = getAbilityTooltipPosition({
    ...commonInput,
    triggerBounds: {
      bottom: 240,
      height: 40,
      left: 0,
      right: 40,
      top: 200,
      width: 40,
    },
  })
  const rightPosition = getAbilityTooltipPosition({
    ...commonInput,
    triggerBounds: {
      bottom: 240,
      height: 40,
      left: 280,
      right: 320,
      top: 200,
      width: 40,
    },
  })

  assert.equal(leftPosition.left, 8)
  assert.equal(rightPosition.left, 72)
})
