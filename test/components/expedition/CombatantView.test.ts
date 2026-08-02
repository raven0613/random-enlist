import assert from 'node:assert/strict'
import test from 'node:test'
import {
  Graphics,
  Sprite,
  Text,
  Texture,
} from 'pixi.js'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  CombatantView,
} from '../../../src/components/expedition/battle/CombatantView.ts'
import {
  DefenseOutpostView,
} from '../../../src/components/expedition/battle/DefenseOutpostView.ts'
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
  const healthFill = view.container.getChildByLabel('health-fill')
  const healthBackground = view.container.getChildByLabel(
    'health-background',
  )
  assert.ok(healthFill instanceof Graphics)
  assert.ok(healthBackground instanceof Graphics)

  return {
    healthFillBounds: healthFill.getBounds(),
    healthBackgroundBounds: healthBackground.getBounds(),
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

  const skillFill = view.container.getChildByLabel('skill-fill')
  const skillBackground = view.container.getChildByLabel(
    'skill-background',
  )
  assert.ok(skillFill instanceof Graphics)
  assert.ok(skillBackground instanceof Graphics)
  assert.equal(
    skillFill.getBounds().width,
    skillBackground.getBounds().width / 2,
  )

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

test('shows actual outpost attack windup progress on the attacking monster', () => {
  const baseCombatant = createHalfHealthCombatant('left')
  const totalSeconds = 2
  const combatant: CombatantState = {
    ...baseCombatant,
    currentAction: {
      type: 'outpost_attack',
      remainingSeconds: totalSeconds / 2,
      totalSeconds,
    },
  }
  const view = new CombatantView(combatant)

  view.sync(combatant, 100, 100, 32, 0)

  const background = view.container.getChildByLabel(
    'outpost-windup-background',
  )
  const fill = view.container.getChildByLabel('outpost-windup-fill')
  const label = view.container.getChildByLabel('outpost-windup-label')
  assert.ok(background instanceof Graphics)
  assert.ok(fill instanceof Graphics)
  assert.ok(label instanceof Text)
  assert.equal(label.visible, true)
  assert.equal(label.text, '攻擊據點')
  assert.equal(fill.getBounds().width, background.getBounds().width / 2)

  view.destroy()
})

test('draws the defense outpost and updates its durability without recreating it', () => {
  const view = new DefenseOutpostView()
  const maximumDurability =
    BATTLE_CONFIG.defenseOutpostBaseDurability
  const currentDurability = maximumDurability - 2
  const pixelWidth = 40

  view.sync({
    positionX: BATTLE_CONFIG.defenseOutpostPositionX,
    unitWidth: BATTLE_CONFIG.defenseOutpostUnitWidth,
    currentDurability,
    maximumDurability,
  }, 24, 100, pixelWidth)

  const durabilityLabel = view.container.getChildByLabel(
    'outpost-durability-label',
  )
  const background = view.container.getChildByLabel(
    'outpost-durability-background',
  )
  const fill = view.container.getChildByLabel(
    'outpost-durability-fill',
  )
  assert.ok(view.container.getChildByLabel('outpost-flag'))
  assert.ok(view.container.getChildByLabel('outpost-supply-boxes'))
  assert.ok(durabilityLabel instanceof Text)
  assert.ok(background instanceof Graphics)
  assert.ok(fill instanceof Graphics)
  assert.equal(
    durabilityLabel.text,
    `據點 ${currentDurability}／${maximumDurability}`,
  )
  assert.equal(
    fill.getBounds().width,
    pixelWidth
      * (currentDurability / maximumDurability),
  )

  view.destroy()
})
