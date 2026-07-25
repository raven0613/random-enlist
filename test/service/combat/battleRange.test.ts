import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  BASIC_ATTACKS,
} from '../../../src/configs/combat/basicAttacks.ts'
import {
  BattleRunner,
} from '../../../src/service/combat/battle/BattleRunner.ts'
import {
  getBasicAttackRange,
  getDistanceBetweenCombatantEdges,
} from '../../../src/service/combat/battle/combatMath.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

function advanceAttackerToRange(
  basicAttackId: 'slash' | 'piercing_shot',
) {
  const runner = new BattleRunner(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: `attacker-${basicAttackId}`,
        positionX: BATTLE_CONFIG.playerDeploymentMinimumX,
        basicAttackId,
        stats: {
          attack: 0,
          movementSpeed: 100,
        },
      })],
      [createCombatantSetup({
        instanceId: `target-${basicAttackId}`,
        teamId: 'enemy',
        positionX: BATTLE_CONFIG.enemyDeploymentMaximumX,
        stats: {
          health: 1_000_000,
          defense: 1_000_000,
          attacksPerSecond: Number.EPSILON,
          movementSpeed: Number.EPSILON,
        },
      })],
    ),
    BATTLE_CONFIG,
  )

  for (let stepIndex = 0; stepIndex < 1_000; stepIndex += 1) {
    runner.advance(BATTLE_CONFIG.fixedStepSeconds)
  }

  const snapshot = runner.getSnapshot()
  const attacker = snapshot.combatants.find(
    ({ instanceId }) =>
      instanceId === `attacker-${basicAttackId}`,
  )
  const target = snapshot.combatants.find(
    ({ instanceId }) =>
      instanceId === `target-${basicAttackId}`,
  )
  const attackConfig = BASIC_ATTACKS.find(
    ({ id }) => id === basicAttackId,
  )

  assert.ok(attacker)
  assert.ok(target)
  assert.ok(attackConfig)

  return {
    edgeDistance: getDistanceBetweenCombatantEdges(
      attacker,
      target,
    ),
    expectedRange: (
      BATTLE_CONFIG.battlefieldMaximumX
      - BATTLE_CONFIG.battlefieldMinimumX
    ) * attackConfig.rangeRatio,
  }
}

test('melee and ranged attacks stop at battlefield-width ratios', () => {
  const melee = advanceAttackerToRange('slash')
  const ranged = advanceAttackerToRange('piercing_shot')
  const comparisonTolerance = BATTLE_CONFIG.fixedStepSeconds

  assert.ok(
    Math.abs(melee.edgeDistance - melee.expectedRange)
    <= comparisonTolerance,
  )
  assert.ok(
    Math.abs(ranged.edgeDistance - ranged.expectedRange)
    <= comparisonTolerance,
  )
  assert.ok(ranged.edgeDistance > melee.edgeDistance)
})

test('attack range scales when the configured battlefield width changes', () => {
  const attackConfig = BASIC_ATTACKS.find(
    ({ id }) => id === 'piercing_shot',
  )

  assert.ok(attackConfig)

  const originalBattlefieldWidth =
    BATTLE_CONFIG.battlefieldMaximumX
    - BATTLE_CONFIG.battlefieldMinimumX
  const widenedBattleConfig = {
    ...BATTLE_CONFIG,
    battlefieldMaximumX:
      BATTLE_CONFIG.battlefieldMinimumX
      + originalBattlefieldWidth * 2,
  }

  assert.equal(
    getBasicAttackRange(attackConfig, widenedBattleConfig),
    getBasicAttackRange(attackConfig, BATTLE_CONFIG) * 2,
  )
})
