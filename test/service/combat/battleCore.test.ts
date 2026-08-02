import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  FORMATION_CONFIG,
} from '../../../src/configs/combat/formationConfig.ts'
import {
  BASIC_ATTACKS,
} from '../../../src/configs/combat/basicAttacks.ts'
import {
  BattleRunner,
} from '../../../src/service/combat/battle/BattleRunner.ts'
import {
  calculateBasicAttackDamage,
  getBasicAttackRange,
} from '../../../src/service/combat/battle/combatMath.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import {
  applyForcedDisplacements,
  separateTeamCombatants,
} from '../../../src/service/combat/battle/separateTeamCombatants.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

function findCombatant(
  runner: BattleRunner,
  instanceId: string,
) {
  return runner.getSnapshot().combatants.find(
    (combatant) => combatant.instanceId === instanceId,
  )
}

test('fixed steps produce the same result for different external update rates', () => {
  const setup = createBattleSetup(
    [createCombatantSetup({ instanceId: 'player' })],
    [createCombatantSetup({
      instanceId: 'enemy',
      teamId: 'enemy',
    })],
  )
  const batchedRunner = new BattleRunner(setup, BATTLE_CONFIG)
  const incrementalRunner = new BattleRunner(setup, BATTLE_CONFIG)
  const stepCount = Math.max(
    1,
    Math.floor(
      BATTLE_CONFIG.maximumAdvanceSecondsPerTick
      / BATTLE_CONFIG.fixedStepSeconds,
    ),
  )

  batchedRunner.advance(
    BATTLE_CONFIG.fixedStepSeconds * stepCount,
  )

  for (let stepIndex = 0; stepIndex < stepCount; stepIndex += 1) {
    incrementalRunner.advance(BATTLE_CONFIG.fixedStepSeconds)
  }

  assert.deepEqual(
    batchedRunner.getSnapshot(),
    incrementalRunner.getSnapshot(),
  )
})

test('caps oversized external updates using battle config', () => {
  const runner = new BattleRunner(
    createBattleSetup(
      [createCombatantSetup({ instanceId: 'player' })],
      [createCombatantSetup({
        instanceId: 'enemy',
        teamId: 'enemy',
      })],
    ),
    BATTLE_CONFIG,
  )

  runner.advance(BATTLE_CONFIG.maximumAdvanceSecondsPerTick * 10)

  assert.ok(
    runner.getSnapshot().simulationTimeSeconds
    <= BATTLE_CONFIG.maximumAdvanceSecondsPerTick,
  )
})

test('finished battles render their final snapshot without interpolation delay', () => {
  const runner = new BattleRunner(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'player',
        positionX: BATTLE_CONFIG.playerDeploymentMaximumX,
        stats: {
          attack: BATTLE_CONFIG.defenseScale * 100,
          attacksPerSecond:
            1 / BATTLE_CONFIG.fixedStepSeconds,
        },
      })],
      [createCombatantSetup({
        instanceId: 'enemy',
        teamId: 'enemy',
        positionX:
          BATTLE_CONFIG.playerDeploymentMaximumX
          + BATTLE_CONFIG.defaultPlayerUnitWidth,
        stats: {
          health: BATTLE_CONFIG.minimumDamage,
        },
      })],
    ),
    BATTLE_CONFIG,
  )

  runner.advance(BATTLE_CONFIG.fixedStepSeconds)

  const renderFrame = runner.getRenderFrame()

  assert.equal(renderFrame.current.phase, 'finished')
  assert.equal(renderFrame.interpolationAlpha, 1)
})

test('calculates basic attack damage from defense and rounding config', () => {
  const attackConfig = BASIC_ATTACKS[0]
  const state = createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'attacker',
        stats: {
          attack: BATTLE_CONFIG.defenseScale,
        },
      })],
      [createCombatantSetup({
        instanceId: 'target',
        teamId: 'enemy',
        stats: {
          defense: BATTLE_CONFIG.defenseScale,
        },
      })],
    ),
    BATTLE_CONFIG,
  )
  const attacker = state.combatants.find(
    ({ instanceId }) => instanceId === 'attacker',
  )
  const target = state.combatants.find(
    ({ instanceId }) => instanceId === 'target',
  )

  assert.ok(attacker)
  assert.ok(target)

  const rawDamage =
    attacker.stats.attack * attackConfig.damageMultiplier
  const mitigatedDamage = rawDamage * (
    1
    - target.stats.defense
      / (
        target.stats.defense
        + BATTLE_CONFIG.defenseScale
      )
  )
  const roundedDamage =
    BATTLE_CONFIG.damageRounding === 'floor'
      ? Math.floor(mitigatedDamage)
      : BATTLE_CONFIG.damageRounding === 'ceil'
        ? Math.ceil(mitigatedDamage)
        : Math.round(mitigatedDamage)

  assert.equal(
    calculateBasicAttackDamage(
      attacker,
      target,
      attackConfig,
      BATTLE_CONFIG,
    ),
    Math.max(BATTLE_CONFIG.minimumDamage, roundedDamage),
  )
})

test('both melee and ranged combatants approach targets only while out of range', () => {
  const meleeStartX = BATTLE_CONFIG.playerDeploymentMinimumX
  const rangedStartX =
    meleeStartX + BATTLE_CONFIG.defaultPlayerUnitWidth
  const targetX = BATTLE_CONFIG.enemyDeploymentMinimumX
  const runner = new BattleRunner(
    createBattleSetup(
      [
        createCombatantSetup({
          instanceId: 'melee',
          positionX: meleeStartX,
          basicAttackId: 'slash',
        }),
        createCombatantSetup({
          instanceId: 'ranged',
          positionX: rangedStartX,
          basicAttackId: 'piercing_shot',
        }),
      ],
      [createCombatantSetup({
        instanceId: 'target',
        teamId: 'enemy',
        positionX: targetX,
        stats: {
          movementSpeed: Number.EPSILON,
          attacksPerSecond: Number.EPSILON,
        },
      })],
    ),
    BATTLE_CONFIG,
  )

  runner.advance(BATTLE_CONFIG.fixedStepSeconds)

  assert.ok((findCombatant(runner, 'melee')?.positionX ?? 0) > meleeStartX)
  assert.ok((findCombatant(runner, 'ranged')?.positionX ?? 0) > rangedStartX)

  const rangedAttack = BASIC_ATTACKS.find(
    ({ id }) => id === 'piercing_shot',
  )

  assert.ok(rangedAttack)
  const rangedAttackDistance = getBasicAttackRange(
    rangedAttack,
    BATTLE_CONFIG,
  )

  const inRangeRunner = new BattleRunner(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'close-ranged',
        positionX:
          targetX
          - rangedAttackDistance
          - BATTLE_CONFIG.defaultPlayerUnitWidth,
        basicAttackId: rangedAttack.id,
      })],
      [createCombatantSetup({
        instanceId: 'close-target',
        teamId: 'enemy',
        positionX: targetX,
        stats: {
          movementSpeed: Number.EPSILON,
          attacksPerSecond: Number.EPSILON,
        },
      })],
    ),
    BATTLE_CONFIG,
  )
  const positionBefore = findCombatant(
    inRangeRunner,
    'close-ranged',
  )?.positionX

  inRangeRunner.advance(BATTLE_CONFIG.fixedStepSeconds)

  assert.equal(
    findCombatant(inRangeRunner, 'close-ranged')?.positionX,
    positionBefore,
  )
})

test('basic attack becomes ready while chasing and fires on entering range', () => {
  const playerX = BATTLE_CONFIG.playerDeploymentMaximumX
  const enemyX = playerX + BATTLE_CONFIG.defaultPlayerUnitWidth * 3
  const runner = new BattleRunner(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'attacker',
        positionX: playerX,
        stats: {
          attacksPerSecond: 2,
          movementSpeed: 100,
        },
      })],
      [createCombatantSetup({
        instanceId: 'target',
        teamId: 'enemy',
        positionX: enemyX,
        stats: {
          health: 1000,
          movementSpeed: Number.EPSILON,
          attacksPerSecond: Number.EPSILON,
        },
      })],
    ),
    BATTLE_CONFIG,
  )

  const timeToReady = 1 / 2
  let elapsedSeconds = 0

  while (elapsedSeconds < timeToReady) {
    const nextElapsedSeconds = Math.min(
      BATTLE_CONFIG.maximumAdvanceSecondsPerTick,
      timeToReady - elapsedSeconds,
    )

    runner.advance(nextElapsedSeconds)
    elapsedSeconds += nextElapsedSeconds
  }

  assert.equal(
    findCombatant(runner, 'attacker')?.basicAttackProgress,
    1,
  )

  let attackObserved = false

  for (
    let stepIndex = 0;
    stepIndex < 300 && !attackObserved;
    stepIndex += 1
  ) {
    const events = runner.advance(BATTLE_CONFIG.fixedStepSeconds)
    attackObserved = events.some(
      (event) =>
        event.type === 'basic_attack'
        && event.attackerId === 'attacker',
    )
  }

  assert.equal(attackObserved, true)
  assert.ok(
    (findCombatant(runner, 'target')?.currentHealth ?? 1000) < 1000,
  )
})

test('retargets another living enemy after the nearest target dies', () => {
  const playerX = BATTLE_CONFIG.playerDeploymentMaximumX
  const runner = new BattleRunner(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'attacker',
        positionX: playerX,
        stats: {
          attack: 1000,
          attacksPerSecond: 100,
        },
      })],
      [
        createCombatantSetup({
          instanceId: 'nearest',
          teamId: 'enemy',
          positionX: playerX + BATTLE_CONFIG.defaultPlayerUnitWidth,
          stats: {
            health: 1,
            movementSpeed: Number.EPSILON,
            attacksPerSecond: Number.EPSILON,
          },
        }),
        createCombatantSetup({
          instanceId: 'remaining',
          teamId: 'enemy',
          positionX: BATTLE_CONFIG.enemyDeploymentMaximumX,
          stats: {
            health: 1000,
            movementSpeed: Number.EPSILON,
            attacksPerSecond: Number.EPSILON,
          },
        }),
      ],
    ),
    BATTLE_CONFIG,
  )

  runner.advance(BATTLE_CONFIG.fixedStepSeconds)
  const positionBeforeRetarget =
    findCombatant(runner, 'attacker')?.positionX ?? playerX
  runner.advance(BATTLE_CONFIG.fixedStepSeconds)

  assert.equal(findCombatant(runner, 'nearest')?.isAlive, false)
  assert.equal(
    findCombatant(runner, 'attacker')?.targetId,
    'remaining',
  )
  assert.ok(
    (findCombatant(runner, 'attacker')?.positionX ?? 0)
    > positionBeforeRetarget,
  )
})

test('separates overlapping allies using each unit width after forced movement', () => {
  const normalWidth = BATTLE_CONFIG.defaultPlayerUnitWidth
  const largeWidth = normalWidth * 2
  const startingPosition = (
    BATTLE_CONFIG.battlefieldMinimumX
    + BATTLE_CONFIG.battlefieldMaximumX
  ) / 2
  const combatants = [
    createCombatantSetup({
      instanceId: 'normal',
      positionX: startingPosition,
      unitWidth: normalWidth,
    }),
    createCombatantSetup({
      instanceId: 'large',
      positionX: startingPosition + largeWidth,
      unitWidth: largeWidth,
    }),
    createCombatantSetup({
      instanceId: 'distant',
      positionX: startingPosition + largeWidth * 4,
      unitWidth: normalWidth,
    }),
  ]
  const displaced = applyForcedDisplacements(
    combatants,
    [{
      combatantId: 'large',
      distance: -largeWidth,
    }],
    BATTLE_CONFIG,
  )
  const separated = separateTeamCombatants(
    displaced,
    'player',
    BATTLE_CONFIG,
  )
  const normal = separated.find(
    ({ instanceId }) => instanceId === 'normal',
  )
  const large = separated.find(
    ({ instanceId }) => instanceId === 'large',
  )
  const distant = separated.find(
    ({ instanceId }) => instanceId === 'distant',
  )
  const requiredDistance = (
    (normalWidth + largeWidth) / 2
  ) * (1 - BATTLE_CONFIG.allowedSameTeamOverlapRatio)

  assert.ok(normal)
  assert.ok(large)
  assert.ok(distant)
  assert.ok(
    Math.abs(large.positionX - normal.positionX)
    >= requiredDistance - Number.EPSILON,
  )
  assert.ok(
    Math.abs(
      (large.positionX + normal.positionX) / 2
      - startingPosition,
    ) < Number.EPSILON * 10,
  )
  assert.equal(
    distant.positionX,
    startingPosition + largeWidth * 4,
  )
})

test('separates every living member of a team larger than five', () => {
  const memberCount = FORMATION_CONFIG.maxPlayerFormationSize + 2
  const centerPosition = (
    BATTLE_CONFIG.battlefieldMinimumX
    + BATTLE_CONFIG.battlefieldMaximumX
  ) / 2
  const combatants = Array.from(
    {
      length: memberCount,
    },
    (_, memberIndex) => createCombatantSetup({
      instanceId: `large-team-${memberIndex}`,
      positionX: centerPosition,
    }),
  )
  const separated = separateTeamCombatants(
    combatants,
    'player',
    BATTLE_CONFIG,
  )
    .slice()
    .sort((first, second) => first.positionX - second.positionX)
  const requiredDistance =
    BATTLE_CONFIG.defaultPlayerUnitWidth
    * (1 - BATTLE_CONFIG.allowedSameTeamOverlapRatio)

  assert.ok(memberCount > 5)
  assert.equal(separated.length, memberCount)

  for (let memberIndex = 1; memberIndex < separated.length; memberIndex += 1) {
    const previous = separated[memberIndex - 1]
    const current = separated[memberIndex]

    assert.ok(previous)
    assert.ok(current)
    assert.ok(
      current.positionX - previous.positionX
      >= requiredDistance - Number.EPSILON * 100,
    )
  }
})
