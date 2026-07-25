import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  BattleRunner,
} from '../../../src/service/combat/battle/BattleRunner.ts'
import {
  separateTeamCombatants,
} from '../../../src/service/combat/battle/separateTeamCombatants.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

test('rear melee movement does not push a stopped ranged ally forward', () => {
  const meleeStartX =
    BATTLE_CONFIG.playerDeploymentMaximumX
    + BATTLE_CONFIG.defaultPlayerUnitWidth
  const rangedStartX =
    meleeStartX + BATTLE_CONFIG.defaultPlayerUnitWidth / 2
  const nearestTargetX =
    rangedStartX + BATTLE_CONFIG.defaultPlayerUnitWidth
  const remainingTargetX = (
    BATTLE_CONFIG.battlefieldMinimumX
    + BATTLE_CONFIG.battlefieldMaximumX
  ) / 2 + BATTLE_CONFIG.defaultPlayerUnitWidth * 8
  const runner = new BattleRunner(
    createBattleSetup(
      [
        createCombatantSetup({
          instanceId: 'rear-melee',
          positionX: meleeStartX,
          basicAttackId: 'slash',
        }),
        createCombatantSetup({
          instanceId: 'front-ranged',
          positionX: rangedStartX,
          basicAttackId: 'piercing_shot',
          stats: {
            attack: 1_000,
            attacksPerSecond: 100,
          },
        }),
      ],
      [
        createCombatantSetup({
          instanceId: 'nearest-target',
          teamId: 'enemy',
          positionX: nearestTargetX,
          stats: {
            health: 1,
            attacksPerSecond: Number.EPSILON,
            movementSpeed: Number.EPSILON,
          },
        }),
        createCombatantSetup({
          instanceId: 'remaining-target',
          teamId: 'enemy',
          positionX: remainingTargetX,
          stats: {
            health: 1_000_000,
            defense: 1_000_000,
            attacksPerSecond: Number.EPSILON,
            movementSpeed: Number.EPSILON,
          },
        }),
      ],
    ),
    BATTLE_CONFIG,
  )

  let nearestTargetIsAlive = true

  for (
    let stepIndex = 0;
    stepIndex < 300 && nearestTargetIsAlive;
    stepIndex += 1
  ) {
    runner.advance(BATTLE_CONFIG.fixedStepSeconds)
    nearestTargetIsAlive = runner.getSnapshot().combatants.find(
      ({ instanceId }) => instanceId === 'nearest-target',
    )?.isAlive ?? false
  }

  assert.equal(
    nearestTargetIsAlive,
    false,
  )

  runner.advance(BATTLE_CONFIG.fixedStepSeconds)

  const snapshot = runner.getSnapshot()
  const melee = snapshot.combatants.find(
    ({ instanceId }) => instanceId === 'rear-melee',
  )
  const ranged = snapshot.combatants.find(
    ({ instanceId }) => instanceId === 'front-ranged',
  )

  assert.ok(melee)
  assert.ok(ranged)
  assert.ok(melee.positionX > meleeStartX)
  assert.equal(ranged.positionX, rangedStartX)
})

test('overlap separation waits until every member of the group stops moving', () => {
  const unitWidth = BATTLE_CONFIG.defaultPlayerUnitWidth
  const requiredDistance =
    unitWidth * (1 - BATTLE_CONFIG.allowedSameTeamOverlapRatio)
  const startingPosition = (
    BATTLE_CONFIG.battlefieldMinimumX
    + BATTLE_CONFIG.battlefieldMaximumX
  ) / 2
  const combatants = [
    createCombatantSetup({
      instanceId: 'moving-member',
      positionX: startingPosition,
    }),
    createCombatantSetup({
      instanceId: 'stopped-member',
      positionX: startingPosition + requiredDistance / 2,
    }),
  ]

  const deferred = separateTeamCombatants(
    combatants,
    'player',
    BATTLE_CONFIG,
    new Set(['moving-member']),
  )

  assert.deepEqual(
    deferred.map(({ positionX }) => positionX),
    combatants.map(({ positionX }) => positionX),
  )

  const separated = separateTeamCombatants(
    deferred,
    'player',
    BATTLE_CONFIG,
  )
  const positions = separated
    .map(({ positionX }) => positionX)
    .sort((first, second) => first - second)

  assert.ok(
    (positions[1] ?? 0) - (positions[0] ?? 0)
    >= requiredDistance - Number.EPSILON * 100,
  )
})
