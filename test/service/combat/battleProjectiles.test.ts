import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  BattleRunner,
} from '../../../src/service/combat/battle/BattleRunner.ts'
import {
  advanceProjectiles,
} from '../../../src/service/combat/battle/advanceProjectiles.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

test('a ranged attack creates a projectile and damage waits for core collision', () => {
  const attackerX = BATTLE_CONFIG.playerDeploymentMaximumX
  const runner = new BattleRunner(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'archer',
        positionX: attackerX,
        basicAttackId: 'piercing_shot',
        stats: {
          attacksPerSecond:
            1 / BATTLE_CONFIG.fixedStepSeconds,
        },
      })],
      [createCombatantSetup({
        instanceId: 'target',
        teamId: 'enemy',
        positionX: BATTLE_CONFIG.enemyDeploymentMinimumX,
        stats: {
          health: 1_000,
          attacksPerSecond: Number.EPSILON,
          movementSpeed: Number.EPSILON,
        },
      })],
    ),
    BATTLE_CONFIG,
  )

  const events = runner.advance(BATTLE_CONFIG.fixedStepSeconds)
  const snapshot = runner.getSnapshot()
  const target = snapshot.combatants.find(
    ({ instanceId }) => instanceId === 'target',
  )

  assert.ok(
    events.some(({ type }) => type === 'projectile_created'),
  )
  assert.ok(snapshot.projectiles.length > 0)
  assert.equal(target?.currentHealth, target?.stats.health)
})

test('a straight projectile is intercepted by the first enemy on its path', () => {
  const attackerX = BATTLE_CONFIG.playerDeploymentMaximumX
  const runner = new BattleRunner(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'archer',
        positionX: attackerX,
        basicAttackId: 'piercing_shot',
        stats: {
          attack: 100,
          attacksPerSecond:
            1 / BATTLE_CONFIG.fixedStepSeconds,
        },
      })],
      [
        createCombatantSetup({
          instanceId: 'intended-target',
          teamId: 'enemy',
          positionX: BATTLE_CONFIG.enemyDeploymentMaximumX,
          stats: {
            health: 1_000,
            attacksPerSecond: Number.EPSILON,
            movementSpeed: Number.EPSILON,
          },
        }),
        createCombatantSetup({
          instanceId: 'interceptor',
          teamId: 'enemy',
          positionX: BATTLE_CONFIG.enemyDeploymentMinimumX,
          stats: {
            health: 1_000,
            attacksPerSecond: Number.EPSILON,
            movementSpeed: Number.EPSILON,
          },
        }),
      ],
    ),
    BATTLE_CONFIG,
  )
  let hitTargetId: string | null = null

  for (let step = 0; step < 300 && hitTargetId === null; step += 1) {
    for (const event of runner.advance(BATTLE_CONFIG.fixedStepSeconds)) {
      if (event.type === 'projectile_hit') {
        hitTargetId = event.targetId
      }
    }
  }

  assert.equal(hitTargetId, 'interceptor')
})

test('ignore-intervening projectile mode only collides with its designated target', () => {
  const state = createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'caster',
        positionX: 30,
      })],
      [
        createCombatantSetup({
          instanceId: 'interceptor',
          teamId: 'enemy',
          positionX: 35,
        }),
        createCombatantSetup({
          instanceId: 'designated',
          teamId: 'enemy',
          positionX: 40,
        }),
      ],
    ),
    BATTLE_CONFIG,
  )
  const result = advanceProjectiles(
    state.combatants,
    [{
      id: 'designated-projectile',
      sourceId: 'caster',
      sourceTeamId: 'player',
      targetId: 'designated',
      positionX: 30,
      direction: 1,
      speed: 1_000,
      collisionWidth: 1,
      maximumDistance: 100,
      maximumLifetimeSeconds: 1,
      travelledDistance: 0,
      elapsedSeconds: 0,
      interception: 'ignore_intervening_units',
      payload: {
        type: 'basic_attack_damage',
        actionId: 'designated-projectile-action',
        rawDamage: 100,
      },
    }],
    BATTLE_CONFIG.fixedStepSeconds,
    1,
    BATTLE_CONFIG,
    'test-battle',
    0,
  )
  const interceptor = result.combatants.find(
    ({ instanceId }) => instanceId === 'interceptor',
  )
  const designated = result.combatants.find(
    ({ instanceId }) => instanceId === 'designated',
  )

  assert.equal(
    interceptor?.currentHealth,
    interceptor?.stats.health,
  )
  assert.ok(
    (designated?.currentHealth ?? 0)
    < (designated?.stats.health ?? 0),
  )
})
