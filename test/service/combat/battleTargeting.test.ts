import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  BASIC_ATTACKS,
} from '../../../src/configs/combat/basicAttacks.ts'
import {
  TARGET_LOCK_STRATEGIES,
} from '../../../src/configs/combat/targeting.ts'
import {
  BattleRunner,
} from '../../../src/service/combat/battle/BattleRunner.ts'
import {
  getBasicAttackRange,
} from '../../../src/service/combat/battle/combatMath.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import {
  selectCombatTarget,
} from '../../../src/service/combat/battle/selectCombatTarget.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

function getSlashConfig() {
  const slashConfig = BASIC_ATTACKS.find(
    ({ id }) => id === 'slash',
  )

  assert.ok(slashConfig)

  return slashConfig
}

function createTargetSelectionScenario() {
  const state = createBattleState(
    createBattleSetup(
      [
        createCombatantSetup({
          instanceId: 'rear-target',
          positionX: 20,
        }),
        createCombatantSetup({
          instanceId: 'front-target',
          positionX: 45,
        }),
      ],
      [createCombatantSetup({
        instanceId: 'attacker',
        teamId: 'enemy',
        positionX: 60,
      })],
    ),
    BATTLE_CONFIG,
  )
  const attacker = state.combatants.find(
    ({ instanceId }) => instanceId === 'attacker',
  )

  assert.ok(attacker)

  const attackerWithOldTarget = {
    ...attacker,
    targetId: 'rear-target',
  }
  const combatants = state.combatants.map((combatant) =>
    combatant.instanceId === attacker.instanceId
      ? attackerWithOldTarget
      : combatant
  )

  return {
    attackerWithOldTarget,
    combatants,
  }
}

test('per-action targeting replaces a living target when another enemy is nearer', () => {
  const {
    attackerWithOldTarget,
    combatants,
  } = createTargetSelectionScenario()
  const attackConfig = getSlashConfig()
  const selectedTarget = selectCombatTarget(
    attackerWithOldTarget,
    combatants,
    attackConfig.targetPriority,
    attackConfig.targetLockStrategy,
  )

  assert.equal(selectedTarget?.instanceId, 'front-target')
})

test('until-defeated targeting keeps a living target then changes after its defeat', () => {
  const {
    attackerWithOldTarget,
    combatants,
  } = createTargetSelectionScenario()
  const attackConfig = getSlashConfig()
  const lockedTarget = selectCombatTarget(
    attackerWithOldTarget,
    combatants,
    attackConfig.targetPriority,
    TARGET_LOCK_STRATEGIES.untilDefeated,
  )

  assert.equal(lockedTarget?.instanceId, 'rear-target')

  const combatantsAfterDefeat = combatants.map((combatant) =>
    combatant.instanceId === 'rear-target'
      ? {
          ...combatant,
          currentHealth: 0,
          isAlive: false,
        }
      : combatant
  )
  const nextTarget = selectCombatTarget(
    attackerWithOldTarget,
    combatantsAfterDefeat,
    attackConfig.targetPriority,
    TARGET_LOCK_STRATEGIES.untilDefeated,
  )

  assert.equal(nextTarget?.instanceId, 'front-target')
})

test('a ready attack selects again after movement before it starts', () => {
  const attackConfig = getSlashConfig()
  const attackerX = (
    BATTLE_CONFIG.battlefieldMinimumX
    + BATTLE_CONFIG.battlefieldMaximumX
  ) / 2
  const unitWidth = BATTLE_CONFIG.defaultPlayerUnitWidth
  const fastMovementSpeed = 100
  const fastMovementDistance =
    fastMovementSpeed
    * BATTLE_CONFIG.movementSpeedToWorldUnits
    * BATTLE_CONFIG.fixedStepSeconds
  const firstTargetDistance =
    unitWidth
    + getBasicAttackRange(attackConfig, BATTLE_CONFIG)
    + fastMovementDistance / 2
  const secondTargetDistance =
    firstTargetDistance + fastMovementDistance / 4
  const runner = new BattleRunner(
    createBattleSetup(
      [
        createCombatantSetup({
          instanceId: 'first-before-movement',
          positionX: attackerX - firstTargetDistance,
          stats: {
            attacksPerSecond: Number.EPSILON,
            movementSpeed: Number.EPSILON,
          },
        }),
        createCombatantSetup({
          instanceId: 'nearest-after-movement',
          positionX: attackerX + secondTargetDistance,
          stats: {
            attacksPerSecond: Number.EPSILON,
            movementSpeed: fastMovementSpeed,
          },
        }),
      ],
      [createCombatantSetup({
        instanceId: 'ready-attacker',
        teamId: 'enemy',
        positionX: attackerX,
        basicAttackId: attackConfig.id,
        stats: {
          attacksPerSecond:
            1 / BATTLE_CONFIG.fixedStepSeconds,
          movementSpeed: Number.EPSILON,
        },
      })],
    ),
    BATTLE_CONFIG,
  )

  const events = runner.advance(BATTLE_CONFIG.fixedStepSeconds)
  const attackEvent = events.find(
    (event) =>
      event.type === 'basic_attack'
      && event.attackerId === 'ready-attacker',
  )

  assert.equal(attackEvent?.type, 'basic_attack')

  if (attackEvent?.type !== 'basic_attack') {
    return
  }

  assert.equal(attackEvent.targetId, 'nearest-after-movement')
})

test('a combatant turns back to chase the only living enemy', () => {
  const attackerStartX =
    BATTLE_CONFIG.enemyDeploymentMinimumX
  const targetX =
    BATTLE_CONFIG.playerDeploymentMinimumX
  const runner = new BattleRunner(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'backward-chaser',
        positionX: attackerStartX,
      })],
      [createCombatantSetup({
        instanceId: 'enemy-behind',
        teamId: 'enemy',
        positionX: targetX,
        stats: {
          attacksPerSecond: Number.EPSILON,
          movementSpeed: Number.EPSILON,
        },
      })],
    ),
    BATTLE_CONFIG,
  )

  runner.advance(BATTLE_CONFIG.fixedStepSeconds)

  const attacker = runner.getSnapshot().combatants.find(
    ({ instanceId }) => instanceId === 'backward-chaser',
  )

  assert.ok(attacker)
  assert.ok(attacker.positionX < attackerStartX)
  assert.equal(attacker.facing, 'left')
})
