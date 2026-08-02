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
  applyDefenseTaunt,
} from '../../../src/service/combat/battle/defense/applyDefenseTaunt.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import type {
  BattleCombatantSetup,
  BattleSetup,
  BattleState,
} from '../../../src/service/combat/battle/combatTypes.ts'
import {
  createCombatantSetup,
} from './battleTestFixtures.ts'

const STANDARD_ADVANCER = MONSTERS.find(
  ({ id }) => id === 'bone_guard',
)!.defenseProfile
const BREAKTHROUGH_PROFILE = MONSTERS.find(
  ({ id }) => id === 'grave_sneak',
)!.defenseProfile

function createEnemy(
  instanceId: string,
  overrides: Partial<BattleCombatantSetup> = {},
): BattleCombatantSetup {
  return createCombatantSetup({
    instanceId,
    teamId: 'enemy',
    positionX: 70,
    stats: {
      health: 10_000,
      attack: 0,
      attacksPerSecond: Number.EPSILON,
      movementSpeed: 100,
    },
    defenseProfile: STANDARD_ADVANCER,
    ...overrides,
  })
}

function createDefenseSetup(
  players: readonly BattleCombatantSetup[],
  enemies: readonly BattleCombatantSetup[],
): BattleSetup {
  return {
    encounterId: 'defense-relationship-test',
    scenario: {
      type: 'defense',
      waves: [{
        id: 'opening',
        arrivalTimeSeconds: 0,
        combatants: enemies,
      }],
      outpostMaximumDurability:
        BATTLE_CONFIG.defenseOutpostBaseDurability,
    },
    teams: {
      player: players,
      enemy: [],
    },
  }
}

function startBattle(setup: BattleSetup): BattleState {
  return advanceBattleStep(
    createBattleState(setup, BATTLE_CONFIG),
    BATTLE_CONFIG,
  ).state
}

test('a breakthrough enemy skips the first available interceptor once', () => {
  const state = startBattle(
    createDefenseSetup(
      [
        createCombatantSetup({
          instanceId: 'first-interceptor',
          positionX: 40,
          unitWidth: 1,
        }),
        createCombatantSetup({
          instanceId: 'second-interceptor',
          positionX: 35,
          unitWidth: 1,
        }),
      ],
      [createEnemy('breakthrough-enemy', {
        positionX: 43,
        unitWidth: 1,
        stats: {
          health: 10_000,
          attack: 0,
          attacksPerSecond: Number.EPSILON,
          movementSpeed: 10_000,
        },
        defenseProfile: BREAKTHROUGH_PROFILE,
      })],
    ),
  )
  const enemy = state.combatants.find(
    ({ instanceId }) => instanceId === 'breakthrough-enemy',
  )

  assert.ok(enemy)
  assert.equal(enemy.remainingBreakthroughs, 0)
  assert.equal(
    enemy.naturalInterceptorId,
    'second-interceptor',
  )
})

test('taunt atomically transfers the closest-to-outpost enemy from natural interception', () => {
  const baseState = startBattle(
    createDefenseSetup(
      [
        createCombatantSetup({
          instanceId: 'taunter',
          positionX: 35,
        }),
        createCombatantSetup({
          instanceId: 'ally',
          positionX: 25,
        }),
      ],
      [
        createEnemy('urgent-enemy', { positionX: 28 }),
        createEnemy('far-enemy', { positionX: 50 }),
      ],
    ),
  )
  const combatants = baseState.combatants.map((combatant) =>
    combatant.instanceId === 'urgent-enemy'
      ? { ...combatant, naturalInterceptorId: 'ally' }
      : combatant
  )
  const result = applyDefenseTaunt({
    combatants,
    sourceId: 'taunter',
    maximumDistance: 100,
    slotCapacity: 1,
  })
  const urgentEnemy = result.combatants.find(
    ({ instanceId }) => instanceId === 'urgent-enemy',
  )
  const farEnemy = result.combatants.find(
    ({ instanceId }) => instanceId === 'far-enemy',
  )

  assert.ok(urgentEnemy)
  assert.ok(farEnemy)
  assert.equal(urgentEnemy.naturalInterceptorId, null)
  assert.equal(urgentEnemy.tauntSourceId, 'taunter')
  assert.equal(farEnemy.tauntSourceId, null)
})
