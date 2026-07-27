import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  StatusDefinition,
} from '../../../src/configs/combat/statuses.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  advanceBattleStatuses,
} from '../../../src/service/combat/statuses/advanceBattleStatuses.ts'
import {
  applyStatus,
} from '../../../src/service/combat/statuses/applyStatus.ts'
import {
  getStatusAttributeMultiplier,
  hasControlStatus,
} from '../../../src/service/combat/statuses/statusQueries.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import {
  calculateFinalDamage,
} from '../../../src/service/combat/battle/combatMath.ts'
import type {
  CombatantState,
} from '../../../src/service/combat/battle/combatTypes.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

function createCombatants(): readonly CombatantState[] {
  return createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'source-a',
        stats: {
          attack: 20,
        },
      })],
      [
        createCombatantSetup({
          instanceId: 'source-b',
          teamId: 'enemy',
          stats: {
            attack: 10,
          },
        }),
        createCombatantSetup({
          instanceId: 'target',
          teamId: 'enemy',
          stats: {
            health: 1_000,
          },
        }),
      ],
    ),
    BATTLE_CONFIG,
  ).combatants
}

function getCombatant(
  combatants: readonly CombatantState[],
  id: string,
): CombatantState {
  const combatant = combatants.find(
    ({ instanceId }) => instanceId === id,
  )

  assert.ok(combatant)

  return combatant
}

const POISON = {
  statusId: 'test_poison',
  tags: ['debuff', 'damage_over_time'],
  durationSeconds: 3,
  maximumStacks: 3,
  stackingGroup: 'test_poison',
  stackingScope: 'per_source_target',
  stackingPolicy: 'stack_by_source',
  sourceDeathPolicy: 'persist',
  payload: {
    type: 'periodic_damage',
    intervalSeconds: 1,
    damageMultiplierPerTick: 0.5,
  },
} as const satisfies StatusDefinition

const SLOW = {
  statusId: 'test_slow',
  tags: ['debuff'],
  durationSeconds: 2,
  maximumStacks: 1,
  stackingGroup: 'test_slow',
  stackingScope: 'global',
  stackingPolicy: 'highest',
  sourceDeathPolicy: 'persist',
  payload: {
    type: 'attribute_modifier',
    attribute: 'movement_speed',
    layer: 'movement_slow',
    operation: 'highest',
    ratio: -0.2,
  },
} as const satisfies StatusDefinition

const STUN = {
  statusId: 'test_stun',
  tags: ['control', 'debuff'],
  durationSeconds: 1,
  maximumStacks: 1,
  stackingGroup: 'test_stun',
  stackingScope: 'per_source_target',
  stackingPolicy: 'independent',
  sourceDeathPolicy: 'persist',
  payload: {
    type: 'control',
    controlType: 'stun',
  },
} as const satisfies StatusDefinition

function applyTestStatus(
  target: CombatantState,
  sourceId: string,
  sequence: number,
  definition: StatusDefinition,
  sourceAttackPower: number,
): ReturnType<typeof applyStatus> {
  return applyStatus({
    definition,
    instanceId: `status:${sequence}`,
    sourceAttackPower,
    sourceId,
    target,
  })
}

test('poison stacks refresh per source without merging different sources', () => {
  let target = getCombatant(createCombatants(), 'target')

  target = applyTestStatus(
    target,
    'source-a',
    1,
    POISON,
    20,
  ).combatant
  target = applyTestStatus(
    target,
    'source-a',
    2,
    POISON,
    20,
  ).combatant
  target = applyTestStatus(
    target,
    'source-b',
    3,
    POISON,
    10,
  ).combatant

  assert.equal(target.statuses.length, 2)
  assert.deepEqual(
    target.statuses.map(({ sourceId, stacks }) => ({
      sourceId,
      stacks,
    })),
    [
      {
        sourceId: 'source-a',
        stacks: 2,
      },
      {
        sourceId: 'source-b',
        stacks: 1,
      },
    ],
  )
})

test('refresh policy renews one matching instance without adding a stack', () => {
  let target = getCombatant(createCombatants(), 'target')
  const refreshable = {
    ...SLOW,
    stackingScope: 'per_source_target',
    stackingPolicy: 'refresh_by_source',
  } satisfies StatusDefinition

  target = applyTestStatus(
    target,
    'source-a',
    1,
    {
      ...refreshable,
      durationSeconds: 1,
    },
    20,
  ).combatant
  target = applyTestStatus(
    target,
    'source-a',
    2,
    refreshable,
    20,
  ).combatant

  assert.equal(target.statuses.length, 1)
  assert.equal(
    target.statuses[0]?.remainingSeconds,
    refreshable.durationSeconds,
  )
  assert.equal(target.statuses[0]?.stacks, 1)
})

test('replace policy removes matching group instances from its scope', () => {
  let target = getCombatant(createCombatants(), 'target')
  const replaceable = {
    ...SLOW,
    stackingPolicy: 'replace',
  } satisfies StatusDefinition

  target = applyTestStatus(
    target,
    'source-a',
    1,
    replaceable,
    20,
  ).combatant
  target = applyTestStatus(
    target,
    'source-b',
    2,
    {
      ...replaceable,
      payload: {
        ...replaceable.payload,
        ratio: -0.3,
      },
    },
    10,
  ).combatant

  assert.equal(target.statuses.length, 1)
  assert.equal(target.statuses[0]?.sourceId, 'source-b')
})

test('highest slow keeps every duration and reveals the weaker slow after expiry', () => {
  let target = getCombatant(createCombatants(), 'target')
  const strongerSlow = {
    ...SLOW,
    durationSeconds: BATTLE_CONFIG.fixedStepSeconds,
    payload: {
      ...SLOW.payload,
      ratio: -0.35,
    },
  } satisfies StatusDefinition

  target = applyTestStatus(
    target,
    'source-a',
    1,
    SLOW,
    20,
  ).combatant
  target = applyTestStatus(
    target,
    'source-b',
    2,
    strongerSlow,
    10,
  ).combatant

  assert.equal(target.statuses.length, 2)
  assert.equal(
    getStatusAttributeMultiplier(
      target.statuses,
      'movement_speed',
    ),
    0.65,
  )

  const advanced = advanceBattleStatuses({
    battleConfig: BATTLE_CONFIG,
    combatants: createCombatants().map((combatant) =>
      combatant.instanceId === target.instanceId
        ? target
        : combatant
    ),
    elapsedSeconds: BATTLE_CONFIG.fixedStepSeconds,
  })
  const advancedTarget = getCombatant(
    advanced.combatants,
    'target',
  )

  assert.equal(advancedTarget.statuses.length, 1)
  assert.equal(
    getStatusAttributeMultiplier(
      advancedTarget.statuses,
      'movement_speed',
    ),
    0.8,
  )
})

test('independent controls expire separately and control until the last instance ends', () => {
  let target = getCombatant(createCombatants(), 'target')
  const shortStun = {
    ...STUN,
    durationSeconds: BATTLE_CONFIG.fixedStepSeconds,
  } satisfies StatusDefinition

  target = applyTestStatus(
    target,
    'source-a',
    1,
    STUN,
    20,
  ).combatant
  target = applyTestStatus(
    target,
    'source-b',
    2,
    shortStun,
    10,
  ).combatant

  const advanced = advanceBattleStatuses({
    battleConfig: BATTLE_CONFIG,
    combatants: createCombatants().map((combatant) =>
      combatant.instanceId === target.instanceId
        ? target
        : combatant
    ),
    elapsedSeconds: BATTLE_CONFIG.fixedStepSeconds,
  })
  const advancedTarget = getCombatant(
    advanced.combatants,
    'target',
  )

  assert.equal(advancedTarget.statuses.length, 1)
  assert.equal(hasControlStatus(advancedTarget.statuses), true)
})

test('source death only removes statuses configured to depend on the source', () => {
  let combatants = createCombatants()
  let target = getCombatant(combatants, 'target')
  const dependentPoison = {
    ...POISON,
    statusId: 'dependent_poison',
    stackingGroup: 'dependent_poison',
    sourceDeathPolicy: 'remove',
  } satisfies StatusDefinition

  target = applyTestStatus(
    target,
    'source-a',
    1,
    POISON,
    20,
  ).combatant
  target = applyTestStatus(
    target,
    'source-a',
    2,
    dependentPoison,
    20,
  ).combatant
  combatants = combatants.map((combatant) => {
    if (combatant.instanceId === 'source-a') {
      return {
        ...combatant,
        currentHealth: 0,
        isAlive: false,
      }
    }

    return combatant.instanceId === target.instanceId
      ? target
      : combatant
  })

  const advanced = advanceBattleStatuses({
    battleConfig: BATTLE_CONFIG,
    combatants,
    elapsedSeconds: BATTLE_CONFIG.fixedStepSeconds,
  })

  assert.deepEqual(
    getCombatant(advanced.combatants, 'target')
      .statuses.map(({ statusId }) => statusId),
    [POISON.statusId],
  )
})

test('periodic damage uses its application snapshot and fixed tick count', () => {
  let combatants = createCombatants()
  let target = getCombatant(combatants, 'target')
  const fixedTickPoison = {
    ...POISON,
    durationSeconds: 3 * BATTLE_CONFIG.fixedStepSeconds,
    payload: {
      ...POISON.payload,
      intervalSeconds: BATTLE_CONFIG.fixedStepSeconds,
    },
  } satisfies StatusDefinition

  target = applyTestStatus(
    target,
    'source-a',
    1,
    fixedTickPoison,
    20,
  ).combatant
  combatants = combatants.map((combatant) => {
    if (combatant.instanceId === 'source-a') {
      return {
        ...combatant,
        currentHealth: 0,
        isAlive: false,
        stats: {
          ...combatant.stats,
          attack: 999,
        },
      }
    }

    return combatant.instanceId === target.instanceId
      ? target
      : combatant
  })

  const initialHealth = target.currentHealth
  const expectedDamagePerTick = calculateFinalDamage(
    20 * fixedTickPoison.payload.damageMultiplierPerTick,
    target,
    BATTLE_CONFIG,
  )

  for (let step = 0; step < 3; step += 1) {
    combatants = advanceBattleStatuses({
      battleConfig: BATTLE_CONFIG,
      combatants,
      elapsedSeconds: BATTLE_CONFIG.fixedStepSeconds,
    }).combatants
  }

  const finalTarget = getCombatant(combatants, 'target')

  assert.equal(
    finalTarget.currentHealth,
    initialHealth - 3 * expectedDamagePerTick,
  )
  assert.equal(finalTarget.statuses.length, 0)
})
