import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  MONSTERS,
} from '../../../src/configs/combat/monsters.ts'
import {
  advanceBattleStep,
} from '../../../src/service/combat/battle/advanceBattleStep.ts'
import {
  applyDamage,
} from '../../../src/service/combat/battle/applyCombatDamage.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import type {
  BattleCombatantSetup,
  BattleState,
} from '../../../src/service/combat/battle/combatTypes.ts'
import {
  createCombatantSetup,
} from './battleTestFixtures.ts'

const ADVANCER = MONSTERS.find(
  ({ id }) => id === 'bone_guard',
)

assert.ok(ADVANCER)

function getOutpostAttackPosition(unitWidth: number): number {
  return BATTLE_CONFIG.defenseOutpostPositionX
    + BATTLE_CONFIG.defenseOutpostUnitWidth / 2
    + unitWidth / 2
}

function createOutpostBattle(): BattleState {
  const enemyUnitWidth = ADVANCER.unitWidth
  const enemy: BattleCombatantSetup = createCombatantSetup({
    instanceId: 'outpost-attacker',
    sourceId: ADVANCER.id,
    displayName: ADVANCER.displayName,
    teamId: 'enemy',
    positionX: getOutpostAttackPosition(enemyUnitWidth),
    unitWidth: enemyUnitWidth,
    stats: {
      health: ADVANCER.stats.health * 10,
      attack: 0,
      attacksPerSecond: Number.EPSILON,
      movementSpeed: ADVANCER.stats.movementSpeed,
    },
    defenseProfile: ADVANCER.defenseProfile,
  })
  const setup = {
    encounterId: 'outpost-cancellation-test',
    scenario: {
      type: 'defense' as const,
      waves: [{
        id: 'opening',
        arrivalTimeSeconds: 0,
        combatants: [enemy],
      }],
      outpostMaximumDurability:
        BATTLE_CONFIG.defenseOutpostBaseDurability,
    },
    teams: {
      player: [createCombatantSetup({
        instanceId: 'first-attacker',
        positionX: BATTLE_CONFIG.defensePlayerDeploymentMaximumX
          - BATTLE_CONFIG.defaultPlayerUnitWidth / 2,
        stats: {
          attack: 1,
          movementSpeed: Number.EPSILON,
        },
      })],
      enemy: [],
    },
  }

  return advanceBattleStep(
    createBattleState(setup, BATTLE_CONFIG),
    BATTLE_CONFIG,
  ).state
}

function getOutpostDurability(state: BattleState): number {
  assert.equal(state.scenario.type, 'defense')

  return state.scenario.type === 'defense'
    ? state.scenario.outpost.currentDurability
    : 0
}

test('first-attacker aggro cancels an outpost windup once without dealing durability damage', () => {
  const started = createOutpostBattle()
  const durabilityBefore = getOutpostDurability(started)
  const damage = applyDamage(
    started.combatants,
    {
      actionId: 'interrupting-hit',
      sourceId: 'first-attacker',
      targetId: 'outpost-attacker',
      kind: 'active_skill',
      rawDamage: 1,
    },
    BATTLE_CONFIG,
  )
  const interrupted = advanceBattleStep({
    ...started,
    combatants: damage.combatants,
  }, BATTLE_CONFIG)
  const attacker = interrupted.state.combatants.find(
    ({ instanceId }) => instanceId === 'outpost-attacker',
  )

  assert.ok(attacker)
  assert.equal(attacker.currentAction?.type, undefined)
  assert.equal(attacker.firstAttackerId, 'first-attacker')
  assert.equal(
    getOutpostDurability(interrupted.state),
    durabilityBefore,
  )
  assert.equal(
    interrupted.events.filter(
      ({ type }) => type === 'outpost_attack_cancelled',
    ).length,
    1,
  )
  assert.equal(
    interrupted.events.some(
      ({ type }) => type === 'outpost_damaged',
    ),
    false,
  )

  const followingStep = advanceBattleStep(
    interrupted.state,
    BATTLE_CONFIG,
  )
  assert.equal(
    followingStep.events.some(
      ({ type }) => type === 'outpost_attack_cancelled',
    ),
    false,
  )
})

test('leaving outpost range cancels the windup before movement and does not damage the outpost', () => {
  const started = createOutpostBattle()
  const durabilityBefore = getOutpostDurability(started)
  const displacedState = {
    ...started,
    combatants: started.combatants.map((combatant) =>
      combatant.instanceId === 'outpost-attacker'
        ? {
            ...combatant,
            positionX:
              BATTLE_CONFIG.defenseReinforcementMinimumX,
          }
        : combatant
    ),
  }
  const interrupted = advanceBattleStep(
    displacedState,
    BATTLE_CONFIG,
  )

  assert.equal(
    interrupted.events.filter(
      ({ type }) => type === 'outpost_attack_cancelled',
    ).length,
    1,
  )
  assert.equal(
    interrupted.events.some(
      ({ type }) => type === 'outpost_damaged',
    ),
    false,
  )
  assert.equal(
    getOutpostDurability(interrupted.state),
    durabilityBefore,
  )
})
