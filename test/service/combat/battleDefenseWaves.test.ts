import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  StatusDefinition,
} from '../../../src/configs/combat/statuses.ts'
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
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import type {
  BattleCombatantSetup,
  BattleSetup,
  BattleState,
  BattleWaveSetup,
} from '../../../src/service/combat/battle/combatTypes.ts'
import {
  applyStatus,
} from '../../../src/service/combat/statuses/applyStatus.ts'
import {
  createCombatantSetup,
} from './battleTestFixtures.ts'

const TEST_STATUS = {
  statusId: 'wave_gap_test_buff',
  tags: ['buff'],
  durationSeconds: 5,
  maximumStacks: 1,
  stackingGroup: 'wave_gap_test_buff',
  stackingScope: 'global',
  stackingPolicy: 'highest',
  sourceDeathPolicy: 'persist',
  payload: {
    type: 'attribute_modifier',
    attribute: 'attack',
    layer: 'attack_buff',
    operation: 'add',
    ratio: 0.2,
  },
} as const satisfies StatusDefinition

function createEnemy(instanceId: string): BattleCombatantSetup {
  return createCombatantSetup({
    instanceId,
    teamId: 'enemy',
    positionX: BATTLE_CONFIG.defenseReinforcementMinimumX
      + BATTLE_CONFIG.defaultPlayerUnitWidth / 2,
    stats: {
      health: 10_000,
      attack: 0,
      movementSpeed: 1,
    },
    defenseProfile: MONSTERS[0].defenseProfile,
  })
}

function createDefenseSetup(
  waves: readonly BattleWaveSetup[],
): BattleSetup {
  return {
    encounterId: 'defense-wave-test',
    scenario: {
      type: 'defense',
      waves,
      outpostMaximumDurability:
        BATTLE_CONFIG.defenseOutpostBaseDurability,
    },
    teams: {
      player: [createCombatantSetup({
        instanceId: 'player',
        positionX: 20,
        stats: {
          attack: 0,
          movementSpeed: 1,
        },
      })],
      enemy: [],
    },
  }
}

function advance(
  state: BattleState,
  steps = 1,
): BattleState {
  let current = state

  for (let step = 0; step < steps; step += 1) {
    current = advanceBattleStep(
      current,
      BATTLE_CONFIG,
    ).state
  }

  return current
}

function defeatEnemy(
  state: BattleState,
  instanceId: string,
): BattleState {
  return {
    ...state,
    combatants: state.combatants.map((combatant) =>
      combatant.instanceId === instanceId
        ? {
            ...combatant,
            currentHealth: 0,
            isAlive: false,
          }
        : combatant
    ),
  }
}

test('defense battle accepts variable waves and starts the first wave at time zero', () => {
  const state = createBattleState(
    createDefenseSetup([
      {
        id: 'opening',
        arrivalTimeSeconds: 0,
        combatants: [createEnemy('enemy-1')],
      },
      {
        id: 'reinforcement',
        arrivalTimeSeconds: 10,
        combatants: [createEnemy('enemy-2')],
      },
      {
        id: 'final',
        arrivalTimeSeconds: 20,
        combatants: [createEnemy('enemy-3')],
      },
    ]),
    BATTLE_CONFIG,
  )

  assert.equal(state.phase, 'fighting')
  assert.equal(state.outcome, null)
  assert.equal(
    state.combatants.some(({ teamId }) => teamId === 'enemy'),
    false,
  )

  const firstStep = advanceBattleStep(state, BATTLE_CONFIG)

  assert.deepEqual(
    firstStep.events.filter(({ type }) => type === 'wave_started'),
    [{
      type: 'wave_started',
      waveId: 'opening',
      waveNumber: 1,
      totalWaves: 3,
    }],
  )
  assert.ok(
    firstStep.state.combatants.some(
      ({ instanceId, isAlive }) =>
        instanceId === 'enemy-1' && isAlive,
    ),
  )
})

test('scheduled waves enter even while a previous wave remains alive', () => {
  let state = createBattleState(
    createDefenseSetup([
      {
        id: 'opening',
        arrivalTimeSeconds: 0,
        combatants: [createEnemy('enemy-1')],
      },
      {
        id: 'overlap',
        arrivalTimeSeconds:
          BATTLE_CONFIG.fixedStepSeconds * 2,
        combatants: [createEnemy('enemy-2')],
      },
    ]),
    BATTLE_CONFIG,
  )

  state = advance(state, 3)

  assert.deepEqual(
    state.combatants
      .filter(({ teamId, isAlive }) => teamId === 'enemy' && isAlive)
      .map(({ instanceId }) => instanceId),
    ['enemy-1', 'enemy-2'],
  )
})

test('an empty wave gap keeps fighting and advances statuses and charge timers', () => {
  let state = createBattleState(
    createDefenseSetup([
      {
        id: 'opening',
        arrivalTimeSeconds: 0,
        combatants: [createEnemy('enemy-1')],
      },
      {
        id: 'late-wave',
        arrivalTimeSeconds: 30,
        combatants: [createEnemy('enemy-2')],
      },
    ]),
    BATTLE_CONFIG,
  )
  state = advance(state)

  const player = state.combatants.find(
    ({ instanceId }) => instanceId === 'player',
  )
  assert.ok(player)

  const playerWithStatus = applyStatus({
    definition: TEST_STATUS,
    instanceId: 'wave-gap-status',
    sourceAttackPower: player.stats.attack,
    sourceId: player.instanceId,
    target: player,
  }).combatant
  const playerWithTimedAction = {
    ...playerWithStatus,
    currentAction: {
      type: 'active_skill' as const,
      skillId: playerWithStatus.activeSkillId,
      targetId: 'enemy-1',
      remainingSeconds: 4,
    },
  }
  const clearedState = defeatEnemy(state, 'enemy-1')
  state = {
    ...clearedState,
    combatants: clearedState.combatants.map(
      (combatant) =>
        combatant.instanceId === player.instanceId
          ? playerWithTimedAction
          : combatant,
    ),
  }
  state = advance(state)

  assert.equal(state.phase, 'fighting')
  assert.equal(state.outcome, null)
  assert.equal(state.scenario.type, 'defense')

  if (state.scenario.type !== 'defense') {
    return
  }

  const clearTime =
    state.scenario.enemyClearStartedAtSeconds
  assert.notEqual(clearTime, null)

  if (clearTime === null) {
    return
  }

  const waveDueTime =
    clearTime
    + BATTLE_CONFIG.defenseWaveEarlyArrivalDelaySeconds

  while (
    state.simulationTimeSeconds
    < waveDueTime - Number.EPSILON
  ) {
    state = advance(state)
  }

  const playerBeforeWave = state.combatants.find(
    ({ instanceId }) => instanceId === 'player',
  )
  assert.ok(playerBeforeWave)
  assert.equal(
    state.combatants.some(
      ({ instanceId, isAlive }) =>
        instanceId === 'enemy-2' && isAlive,
    ),
    false,
  )
  assert.ok(playerBeforeWave.activeSkillProgress > 0)
  assert.ok(playerBeforeWave.basicAttackProgress > 0)
  assert.ok(
    (playerBeforeWave.currentAction?.remainingSeconds ?? 4)
      < playerWithTimedAction.currentAction.remainingSeconds,
  )
  assert.ok(
    (playerBeforeWave.statuses[0]?.remainingSeconds ?? 5)
    < TEST_STATUS.durationSeconds,
  )
  assert.equal(state.phase, 'fighting')

  state = advance(state)

  assert.ok(
    state.combatants.some(
      ({ instanceId, isAlive }) =>
        instanceId === 'enemy-2' && isAlive,
    ),
  )
})

test('defense victory occurs only after the final scheduled wave is cleared', () => {
  let state = createBattleState(
    createDefenseSetup([
      {
        id: 'only-wave',
        arrivalTimeSeconds: 0,
        combatants: [createEnemy('enemy-1')],
      },
    ]),
    BATTLE_CONFIG,
  )

  state = advance(state)
  state = defeatEnemy(state, 'enemy-1')
  state = advance(state)

  assert.equal(state.phase, 'finished')
  assert.equal(state.outcome, 'player_victory')
})

test('battle movement may enter the reinforcement region after deployment', () => {
  const enemy = {
    ...createEnemy('enemy-1'),
    positionX:
      BATTLE_CONFIG.defenseReinforcementMaximumX
      - BATTLE_CONFIG.defaultPlayerUnitWidth / 2,
  }
  let state = createBattleState(
    {
      encounterId: 'reinforcement-region-movement',
      scenario: {
        type: 'defense',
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
          instanceId: 'player',
          positionX:
            BATTLE_CONFIG.defensePlayerDeploymentMaximumX
            - BATTLE_CONFIG.defaultPlayerUnitWidth / 2,
          stats: {
            attack: 0,
            movementSpeed: 1_000,
          },
        })],
        enemy: [],
      },
    },
    BATTLE_CONFIG,
  )

  for (
    let step = 0;
    step < 30
      && (
        state.combatants.find(
          ({ instanceId }) => instanceId === 'player',
        )?.positionX ?? 0
      ) <= BATTLE_CONFIG.defenseReinforcementMinimumX;
    step += 1
  ) {
    state = advance(state)
  }

  const player = state.combatants.find(
    ({ instanceId }) => instanceId === 'player',
  )
  assert.ok(player)
  assert.ok(
    player.positionX
      > BATTLE_CONFIG.defenseReinforcementMinimumX,
  )
  assert.ok(
    player.positionX + player.unitWidth / 2
      <= BATTLE_CONFIG.battlefieldMaximumX,
  )
})

test('defense wave schedules reject delayed openings and decreasing arrivals', () => {
  assert.throws(
    () => createBattleState(
      createDefenseSetup([{
        id: 'late-opening',
        arrivalTimeSeconds: 1,
        combatants: [createEnemy('enemy-1')],
      }]),
      BATTLE_CONFIG,
    ),
    /first wave.*time zero/i,
  )

  assert.throws(
    () => createBattleState(
      createDefenseSetup([
        {
          id: 'opening',
          arrivalTimeSeconds: 0,
          combatants: [createEnemy('enemy-1')],
        },
        {
          id: 'later',
          arrivalTimeSeconds: 3,
          combatants: [createEnemy('enemy-2')],
        },
        {
          id: 'invalid',
          arrivalTimeSeconds: 2,
          combatants: [createEnemy('enemy-3')],
        },
      ]),
      BATTLE_CONFIG,
    ),
    /arrival times.*non-decreasing/i,
  )

  assert.throws(
    () => createBattleState(
      createDefenseSetup([{
        id: 'missing-defense-profile',
        arrivalTimeSeconds: 0,
        combatants: [createCombatantSetup({
          instanceId: 'invalid-enemy',
          teamId: 'enemy',
        })],
      }]),
      BATTLE_CONFIG,
    ),
    /enemy without a defense profile/i,
  )
})
