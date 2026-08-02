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
  BattleSetup,
  BattleState,
} from '../../../src/service/combat/battle/combatTypes.ts'
import {
  createCombatantSetup,
} from './battleTestFixtures.ts'

const STANDARD_ADVANCER = MONSTERS.find(
  ({ id }) => id === 'bone_guard',
)!.defenseProfile
const RANGED_PROFILE = MONSTERS.find(
  ({ id }) => id === 'ruin_archer',
)!.defenseProfile
const SUPPORT_PROFILE = MONSTERS.find(
  ({ id }) => id === 'spore_witch',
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
  outpostMaximumDurability =
    BATTLE_CONFIG.defenseOutpostBaseDurability,
): BattleSetup {
  return {
    encounterId: 'defense-core-test',
    scenario: {
      type: 'defense',
      waves: [{
        id: 'opening',
        arrivalTimeSeconds: 0,
        combatants: enemies,
      }],
      outpostMaximumDurability,
    },
    teams: {
      player: players,
      enemy: [],
    },
  }
}

function startBattle(
  setup: BattleSetup,
  battleConfig = BATTLE_CONFIG,
): BattleState {
  return advanceBattleStep(
    createBattleState(setup, battleConfig),
    battleConfig,
  ).state
}

function advance(
  inputState: BattleState,
  steps: number,
  battleConfig = BATTLE_CONFIG,
): BattleState {
  let state = inputState

  for (let index = 0; index < steps; index += 1) {
    state = advanceBattleStep(state, battleConfig).state
  }

  return state
}

test('defense state owns a durable non-combatant outpost', () => {
  const state = createBattleState(
    createDefenseSetup(
      [createCombatantSetup({ instanceId: 'player' })],
      [createEnemy('enemy')],
    ),
    BATTLE_CONFIG,
  )

  assert.equal(state.scenario.type, 'defense')
  if (state.scenario.type !== 'defense') return

  assert.deepEqual(state.scenario.outpost, {
    positionX: BATTLE_CONFIG.defenseOutpostPositionX,
    unitWidth: BATTLE_CONFIG.defenseOutpostUnitWidth,
    currentDurability:
      BATTLE_CONFIG.defenseOutpostBaseDurability,
    maximumDurability:
      BATTLE_CONFIG.defenseOutpostBaseDurability,
  })
  assert.equal(
    state.combatants.some(
      ({ instanceId }) => instanceId === 'outpost',
    ),
    false,
  )
})

test('an unengaged defense enemy advances left even when a player is behind it', () => {
  const enemyStartX = 60
  const state = startBattle(
    createDefenseSetup(
      [createCombatantSetup({
        instanceId: 'player-behind',
        positionX: 80,
      })],
      [createEnemy('advancer', { positionX: enemyStartX })],
    ),
  )
  const enemy = state.combatants.find(
    ({ instanceId }) => instanceId === 'advancer',
  )

  assert.ok(enemy)
  assert.ok(enemy.positionX < enemyStartX)
  assert.equal(enemy.facing, 'left')
})

test('a ranged defense enemy stops when a player is in its attack range', () => {
  const enemyStartX = 60
  const state = startBattle(
    createDefenseSetup(
      [createCombatantSetup({
        instanceId: 'ranged-target',
        positionX: 30,
      })],
      [createEnemy('ranged-enemy', {
        positionX: enemyStartX,
        basicAttackId: 'piercing_shot',
        defenseProfile: RANGED_PROFILE,
      })],
    ),
  )
  const enemy = state.combatants.find(
    ({ instanceId }) => instanceId === 'ranged-enemy',
  )

  assert.ok(enemy)
  assert.equal(enemy.positionX, enemyStartX)
})

test('a support enemy stops for an effective ally heal in range', () => {
  let state = startBattle(
    createDefenseSetup(
      [createCombatantSetup({
        instanceId: 'distant-player',
        positionX: 10,
      })],
      [
        createEnemy('support-enemy', {
          positionX: 60,
          basicAttackId: 'magic_bolt',
          activeSkillId: 'emergency_heal',
          defenseProfile: SUPPORT_PROFILE,
        }),
        createEnemy('wounded-ally', { positionX: 50 }),
      ],
    ),
  )
  const supportBefore = state.combatants.find(
    ({ instanceId }) => instanceId === 'support-enemy',
  )
  assert.ok(supportBefore)

  state = {
    ...state,
    combatants: state.combatants.map((combatant) => {
      if (combatant.instanceId === 'support-enemy') {
        return { ...combatant, activeSkillProgress: 1 }
      }

      return combatant.instanceId === 'wounded-ally'
        ? {
            ...combatant,
            currentHealth: combatant.stats.health / 2,
          }
        : combatant
    }),
  }
  state = advance(state, 1)
  const supportAfter = state.combatants.find(
    ({ instanceId }) => instanceId === 'support-enemy',
  )

  assert.ok(supportAfter)
  assert.equal(supportAfter.positionX, supportBefore.positionX)
  assert.equal(supportAfter.currentAction?.type, 'active_skill')
  assert.equal(
    supportAfter.currentAction?.type === 'active_skill'
      ? supportAfter.currentAction.targetId
      : null,
    'wounded-ally',
  )
})

test('natural interception fills two slots and every enemy skips a full interceptor', () => {
  const frontX = 40
  const state = startBattle(
    createDefenseSetup(
      [
        createCombatantSetup({
          instanceId: 'front-player',
          positionX: frontX,
        }),
        createCombatantSetup({
          instanceId: 'rear-player',
          positionX: 20,
        }),
      ],
      ['first', 'second', 'third'].map((id, index) =>
        createEnemy(id, {
          positionX: frontX + 2.1 + index * 0.01,
          unitWidth: 0.2,
        })
      ),
    ),
  )
  const enemies = state.combatants.filter(
    ({ teamId }) => teamId === 'enemy',
  )

  assert.equal(
    enemies.filter(
      ({ naturalInterceptorId }) =>
        naturalInterceptorId === 'front-player',
    ).length,
    BATTLE_CONFIG.defenseBaseNaturalInterceptCapacity,
  )
  assert.equal(
    enemies.find(({ instanceId }) => instanceId === 'third')
      ?.naturalInterceptorId,
    null,
  )
})

test('only the first effective attacker establishes remembered aggro', () => {
  const state = startBattle(
    createDefenseSetup(
      [
        createCombatantSetup({ instanceId: 'first-attacker' }),
        createCombatantSetup({ instanceId: 'later-attacker' }),
      ],
      [createEnemy('aggro-enemy')],
    ),
  )
  let result = applyDamage(
    state.combatants,
    {
      actionId: 'first-hit',
      sourceId: 'first-attacker',
      targetId: 'aggro-enemy',
      kind: 'active_skill',
      rawDamage: 10,
    },
    BATTLE_CONFIG,
  )

  result = applyDamage(
    result.combatants,
    {
      actionId: 'later-hit',
      sourceId: 'later-attacker',
      targetId: 'aggro-enemy',
      kind: 'active_skill',
      rawDamage: 10,
    },
    BATTLE_CONFIG,
  )
  const enemy = result.combatants.find(
    ({ instanceId }) => instanceId === 'aggro-enemy',
  )

  assert.ok(enemy)
  assert.equal(enemy.hasEvaluatedFirstAttacker, true)
  assert.equal(enemy.firstAttackerId, 'first-attacker')
})

test('an enemy pursuing first-attacker aggro can be intercepted along the return path', () => {
  let state = startBattle(
    createDefenseSetup(
      [
        createCombatantSetup({
          instanceId: 'intervening-player',
          positionX: 70,
        }),
        createCombatantSetup({
          instanceId: 'aggro-source',
          positionX: 80,
        }),
      ],
      [createEnemy('returning-enemy', {
        positionX: 60,
        stats: {
          health: 10_000,
          attack: 0,
          attacksPerSecond: Number.EPSILON,
          movementSpeed: 10_000,
        },
      })],
    ),
  )
  const damage = applyDamage(
    state.combatants,
    {
      actionId: 'return-path-hit',
      sourceId: 'aggro-source',
      targetId: 'returning-enemy',
      kind: 'active_skill',
      rawDamage: 10,
    },
    BATTLE_CONFIG,
  )

  state = advance({ ...state, combatants: damage.combatants }, 2)
  const enemy = state.combatants.find(
    ({ instanceId }) => instanceId === 'returning-enemy',
  )

  assert.ok(enemy)
  assert.equal(
    enemy.naturalInterceptorId,
    'intervening-player',
  )
})

test('a full first attacker consumes the one-time aggro check without falling back to later hits', () => {
  const state = startBattle(
    createDefenseSetup(
      [
        createCombatantSetup({ instanceId: 'full-attacker' }),
        createCombatantSetup({ instanceId: 'later-attacker' }),
      ],
      [
        createEnemy('occupied-a'),
        createEnemy('occupied-b'),
        createEnemy('aggro-target'),
      ],
    ),
  )
  const occupiedIds = new Set(['occupied-a', 'occupied-b'])
  const occupiedCombatants = state.combatants.map((combatant) =>
    occupiedIds.has(combatant.instanceId)
      ? { ...combatant, naturalInterceptorId: 'full-attacker' }
      : combatant
  )
  let result = applyDamage(
    occupiedCombatants,
    {
      actionId: 'full-source-hit',
      sourceId: 'full-attacker',
      targetId: 'aggro-target',
      kind: 'active_skill',
      rawDamage: 10,
    },
    BATTLE_CONFIG,
  )

  result = applyDamage(
    result.combatants,
    {
      actionId: 'later-source-hit',
      sourceId: 'later-attacker',
      targetId: 'aggro-target',
      kind: 'active_skill',
      rawDamage: 10,
    },
    BATTLE_CONFIG,
  )
  const target = result.combatants.find(
    ({ instanceId }) => instanceId === 'aggro-target',
  )

  assert.ok(target)
  assert.equal(target.hasEvaluatedFirstAttacker, true)
  assert.equal(target.firstAttackerId, null)
})

test('outpost durability changes only after a completed attack and reaches defeat at zero', () => {
  const battleConfig = {
    ...BATTLE_CONFIG,
    defenseOutpostBaseDurability: 1,
  }
  const enemyWidth = 1
  const enemyStartX =
    battleConfig.defenseOutpostPositionX
    + battleConfig.defenseOutpostUnitWidth / 2
    + enemyWidth / 2
  let state = startBattle(
    createDefenseSetup(
      [createCombatantSetup({
        instanceId: 'distant-player',
        positionX: 80,
        stats: {
          attack: 0,
          movementSpeed: Number.EPSILON,
        },
      })],
      [createEnemy('outpost-attacker', {
        positionX: enemyStartX,
        unitWidth: enemyWidth,
      })],
      battleConfig.defenseOutpostBaseDurability,
    ),
    battleConfig,
  )

  assert.equal(state.scenario.type, 'defense')
  if (state.scenario.type !== 'defense') return

  assert.equal(
    state.scenario.outpost.currentDurability,
    state.scenario.outpost.maximumDurability,
  )
  assert.equal(
    state.combatants.find(
      ({ instanceId }) => instanceId === 'outpost-attacker',
    )?.currentAction?.type,
    'outpost_attack',
  )

  const windupSteps = Math.ceil(
    STANDARD_ADVANCER.outpostAttack.initialWindupSeconds
    / battleConfig.fixedStepSeconds,
  )
  state = advance(state, windupSteps, battleConfig)

  assert.equal(state.scenario.type, 'defense')
  if (state.scenario.type !== 'defense') return

  assert.equal(state.scenario.outpost.currentDurability, 0)

  state = advance(state, 1, battleConfig)
  assert.equal(state.outcome, 'player_defeat')
})
