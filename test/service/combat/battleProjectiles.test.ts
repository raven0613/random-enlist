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

test('a piercing projectile hits every path target once in stable order and keeps flying', () => {
  const state = createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'caster',
        positionX: 30,
      })],
      [35, 40, 45].map((positionX, index) =>
        createCombatantSetup({
          instanceId: `path-target-${index}`,
          teamId: 'enemy',
          positionX,
          stats: {
            health: 1_000,
            defense: 0,
          },
        })
      ),
    ),
    BATTLE_CONFIG,
  )
  const projectile = {
    id: 'piercing-projectile',
    sourceId: 'caster',
    sourceTeamId: 'player' as const,
    targetId: 'path-target-0',
    positionX: 30,
    direction: 1 as const,
    speed: 1_000,
    collisionWidth: 1,
    maximumDistance: 100,
    maximumLifetimeSeconds: 2,
    travelledDistance: 0,
    elapsedSeconds: 0,
    interception: 'pierce_valid_units' as const,
    maximumHits: null,
    hitTargetIds: [] as readonly string[],
    payload: {
      type: 'basic_attack_damage' as const,
      actionId: 'piercing-action',
      basicAttackId: 'piercing_shot' as const,
      rawDamage: 100,
    },
  }
  const first = advanceProjectiles(
    state.combatants,
    [projectile],
    BATTLE_CONFIG.fixedStepSeconds,
    1,
    BATTLE_CONFIG,
    'test-battle',
    0,
  )
  const hitEvents = first.events.filter(
    (event) => event.type === 'projectile_hit',
  )

  assert.deepEqual(
    hitEvents.map(({ targetId }) => targetId),
    ['path-target-0', 'path-target-1', 'path-target-2'],
  )
  assert.ok(
    first.combatants
      .filter(({ teamId }) => teamId === 'enemy')
      .every(
        (combatant) =>
          combatant.currentHealth < combatant.stats.health,
      ),
  )
  assert.equal(first.projectiles.length, 1)
  const continuing = first.projectiles[0]
  assert.ok(continuing)
  assert.deepEqual(
    continuing.interception === 'pierce_valid_units'
      ? continuing.hitTargetIds
      : [],
    ['path-target-0', 'path-target-1', 'path-target-2'],
  )

  const healthAfterFirstStep = first.combatants.map(
    ({ instanceId, currentHealth }) => [instanceId, currentHealth],
  )
  const second = advanceProjectiles(
    first.combatants,
    first.projectiles,
    BATTLE_CONFIG.fixedStepSeconds,
    first.nextEffectSequence,
    BATTLE_CONFIG,
    'test-battle',
    BATTLE_CONFIG.fixedStepSeconds,
  )

  assert.deepEqual(
    second.combatants.map(
      ({ instanceId, currentHealth }) => [instanceId, currentHealth],
    ),
    healthAfterFirstStep,
  )
})

test('a piercing projectile respects its configured path hit limit', () => {
  const state = createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'caster',
        positionX: 30,
      })],
      [35, 40, 45].map((positionX, index) =>
        createCombatantSetup({
          instanceId: `limited-target-${index}`,
          teamId: 'enemy',
          positionX,
          stats: { health: 1_000, defense: 0 },
        })
      ),
    ),
    BATTLE_CONFIG,
  )
  const maximumHits = 2
  const result = advanceProjectiles(
    state.combatants,
    [{
      id: 'limited-piercing-projectile',
      sourceId: 'caster',
      sourceTeamId: 'player',
      targetId: null,
      positionX: 30,
      direction: 1,
      speed: 1_000,
      collisionWidth: 1,
      maximumDistance: 100,
      maximumLifetimeSeconds: 2,
      travelledDistance: 0,
      elapsedSeconds: 0,
      interception: 'pierce_valid_units',
      maximumHits,
      hitTargetIds: [],
      payload: {
        type: 'basic_attack_damage',
        actionId: 'limited-piercing-action',
        basicAttackId: 'piercing_shot',
        rawDamage: 100,
      },
    }],
    BATTLE_CONFIG.fixedStepSeconds,
    1,
    BATTLE_CONFIG,
    'test-battle',
    0,
  )

  assert.equal(
    result.events.filter(
      ({ type }) => type === 'projectile_hit',
    ).length,
    maximumHits,
  )
  assert.equal(result.projectiles.length, 0)
  const untouched = result.combatants.find(
    ({ instanceId }) => instanceId === 'limited-target-2',
  )
  assert.equal(untouched?.currentHealth, untouched?.stats.health)
})
