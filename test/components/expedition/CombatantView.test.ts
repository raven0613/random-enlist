import assert from 'node:assert/strict'
import test from 'node:test'
import {
  Graphics,
  Sprite,
  Texture,
} from 'pixi.js'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  CombatantView,
} from '../../../src/components/expedition/battle/CombatantView.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import type {
  CombatantFacing,
  CombatantState,
} from '../../../src/service/combat/battle/combatTypes.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from '../../service/combat/battleTestFixtures.ts'

function createHalfHealthCombatant(
  facing: CombatantFacing,
): CombatantState {
  const state = createBattleState(
    createBattleSetup(
      [createCombatantSetup({ instanceId: 'view-player' })],
      [createCombatantSetup({
        instanceId: 'view-enemy',
        teamId: 'enemy',
      })],
    ),
    BATTLE_CONFIG,
  )
  const combatant = state.combatants.find(
    ({ instanceId }) => instanceId === 'view-player',
  )

  assert.ok(combatant)

  return {
    ...combatant,
    currentHealth: combatant.stats.health / 2,
    facing,
  }
}

function getHealthBarBounds(view: CombatantView) {
  const graphicBounds = view.container.children
    .filter((child): child is Graphics => child instanceof Graphics)
    .map((graphic) => graphic.getBounds())
  const minimumHeight = Math.min(
    ...graphicBounds.map(({ height }) => height),
  )
  const healthBarBounds = graphicBounds
    .filter(({ height }) => height === minimumHeight)
    .sort((first, second) => first.width - second.width)
  const healthFillBounds = healthBarBounds[0]
  const healthBackgroundBounds = healthBarBounds[1]

  assert.equal(healthBarBounds.length, 2)
  assert.ok(healthFillBounds)
  assert.ok(healthBackgroundBounds)

  return {
    healthFillBounds,
    healthBackgroundBounds,
  }
}

test('health decreases from right to left regardless of facing', () => {
  const visibleBoundsByFacing = (
    ['left', 'right'] as const
  ).map((facing) => {
    const combatant = createHalfHealthCombatant(facing)
    const view = new CombatantView(combatant)

    view.sync(combatant, 100, 100, 32, 0)

    const {
      healthFillBounds,
      healthBackgroundBounds,
    } = getHealthBarBounds(view)

    assert.equal(
      healthFillBounds.minX,
      healthBackgroundBounds.minX,
    )
    assert.ok(
      healthFillBounds.maxX < healthBackgroundBounds.maxX,
    )

    const visibleBounds = {
      minimumX: healthFillBounds.minX,
      maximumX: healthFillBounds.maxX,
    }

    view.destroy()

    return visibleBounds
  })

  assert.deepEqual(
    visibleBoundsByFacing[0],
    visibleBoundsByFacing[1],
  )
})

test('active skill gauge uses the combat snapshot progress', () => {
  const baseCombatant = createHalfHealthCombatant('right')
  const combatant = {
    ...baseCombatant,
    activeSkillProgress: 0.5,
  }
  const view = new CombatantView(combatant)

  view.sync(combatant, 100, 100, 32, 0)

  const skillBars = view.container.children
    .filter((child): child is Graphics => child instanceof Graphics)
    .map((graphic) => graphic.getBounds())
    .filter(({ height }) => height === 5)
    .sort((first, second) => first.width - second.width)

  assert.equal(skillBars.length, 2)
  assert.ok(skillBars[0])
  assert.ok(skillBars[1])
  assert.equal(skillBars[0].width, skillBars[1].width / 2)

  view.destroy()
})

test('uses a loaded portrait sprite for player combatants', () => {
  const combatant = createHalfHealthCombatant('right')
  const view = new CombatantView(
    combatant,
    new Map([
      ['ember', Texture.WHITE],
    ]),
  )

  assert.ok(
    view.container.children.some(
      (child) => child instanceof Sprite,
    ),
  )

  view.destroy()
})
