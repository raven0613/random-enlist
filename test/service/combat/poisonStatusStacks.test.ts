import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  StatusDefinition,
} from '../../../src/configs/combat/statuses.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import type {
  CombatantState,
} from '../../../src/service/combat/battle/combatTypes.ts'
import {
  advanceBattleStatuses,
} from '../../../src/service/combat/statuses/advanceBattleStatuses.ts'
import {
  applyStatus,
} from '../../../src/service/combat/statuses/applyStatus.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

const LAYERED_POISON = {
  statusId: 'layered_poison',
  tags: ['debuff', 'damage_over_time'],
  durationSeconds: 6,
  maximumStacks: 3,
  stackingGroup: 'layered_poison',
  stackingScope: 'per_source_target',
  stackingPolicy: 'independent_stack_refresh_by_source',
  sourceDeathPolicy: 'persist',
  payload: {
    type: 'periodic_damage',
    intervalSeconds: 1,
    damageMultiplierPerTick: 0.1,
  },
} as const satisfies StatusDefinition

function createTarget(): CombatantState {
  const state = createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'source-a',
      })],
      [createCombatantSetup({
        instanceId: 'target',
        teamId: 'enemy',
        stats: {
          health: 10_000,
          defense: 0,
        },
      })],
    ),
    BATTLE_CONFIG,
  )
  const target = state.combatants.find(
    ({ instanceId }) => instanceId === 'target',
  )

  assert.ok(target)
  return target
}

function applyLayer(
  target: CombatantState,
  sourceId: string,
  sequence: number,
  sourceAttackPower: number,
) {
  return applyStatus({
    definition: LAYERED_POISON,
    instanceId: `poison:${sequence}`,
    sourceAttackPower,
    sourceId,
    target,
  })
}

test('independent refreshed stacks preserve each application snapshot and isolate sources', () => {
  let target = createTarget()

  target = applyLayer(target, 'source-a', 1, 20).combatant
  target = applyLayer(target, 'source-b', 2, 10).combatant
  target = advanceBattleStatuses({
    battleConfig: BATTLE_CONFIG,
    combatants: [target],
    elapsedSeconds: 2,
  }).combatants[0] ?? target
  target = applyLayer(target, 'source-a', 3, 40).combatant

  const sourceAStacks = target.statuses.filter(
    ({ sourceId }) => sourceId === 'source-a',
  )
  const sourceBStack = target.statuses.find(
    ({ sourceId }) => sourceId === 'source-b',
  )

  assert.deepEqual(
    sourceAStacks.map(
      ({ snapshot }) => snapshot.sourceAttackPower,
    ),
    [20, 40],
  )
  assert.ok(
    sourceAStacks.every(
      ({ remainingSeconds }) =>
        remainingSeconds === LAYERED_POISON.durationSeconds,
    ),
  )
  assert.equal(sourceBStack?.remainingSeconds, 4)
})

test('independent refreshed stacks report the maximum transition only once', () => {
  let target = createTarget()
  const reachedMaximum: boolean[] = []

  for (let sequence = 1; sequence <= 4; sequence += 1) {
    const result = applyLayer(
      target,
      'source-a',
      sequence,
      sequence * 10,
    )

    target = result.combatant
    reachedMaximum.push(result.reachedMaximumStacks)
  }

  assert.equal(target.statuses.length, LAYERED_POISON.maximumStacks)
  assert.deepEqual(
    reachedMaximum,
    [false, false, true, false],
  )
})
