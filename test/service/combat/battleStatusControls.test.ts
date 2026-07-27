import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  StatusDefinition,
} from '../../../src/configs/combat/statuses.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  advanceCombatantTimers,
} from '../../../src/service/combat/battle/advanceCombatantTimers.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import {
  applyStatus,
} from '../../../src/service/combat/statuses/applyStatus.ts'
import {
  removeSleepAfterDamage,
} from '../../../src/service/combat/statuses/statusQueries.ts'
import type {
  CombatantState,
} from '../../../src/service/combat/battle/combatTypes.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

function createControlDefinition(
  controlType: 'stun' | 'sleep',
  durationSeconds = 1,
): StatusDefinition {
  return {
    statusId: controlType,
    tags: ['control', 'debuff'],
    durationSeconds,
    maximumStacks: 1,
    stackingGroup: controlType,
    stackingScope: 'per_source_target',
    stackingPolicy: 'independent',
    sourceDeathPolicy: 'persist',
    payload: {
      type: 'control',
      controlType,
    },
  }
}

function createCaster(
  activeSkillId: 'explosive_fireball' | 'shield_bash',
): CombatantState {
  const state = createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'caster',
        activeSkillId,
      })],
      [createCombatantSetup({
        instanceId: 'enemy',
        teamId: 'enemy',
      })],
    ),
    BATTLE_CONFIG,
  )
  const caster = state.combatants.find(
    ({ instanceId }) => instanceId === 'caster',
  )

  assert.ok(caster)

  return caster
}

function applyControl(
  target: CombatantState,
  controlType: 'stun' | 'sleep',
): CombatantState {
  return applyStatus({
    definition: createControlDefinition(controlType),
    instanceId: `status:${target.statuses.length + 1}`,
    sourceAttackPower: 10,
    sourceId: 'enemy',
    target,
  }).combatant
}

test('positive final damage removes sleep statuses but preserves stun', () => {
  let caster = createCaster('shield_bash')

  caster = applyControl(caster, 'sleep')
  caster = applyControl(caster, 'stun')

  assert.equal(
    removeSleepAfterDamage(caster.statuses, 0).length,
    caster.statuses.length,
  )
  assert.deepEqual(
    removeSleepAfterDamage(caster.statuses, 1)
      .map(({ payload }) => payload),
    [{
      type: 'control',
      controlType: 'stun',
    }],
  )
})

test('reset-and-pause policy resets and pauses its skill gauge', () => {
  const caster = createCaster('explosive_fireball')
  const controlledCaster = applyControl(
    {
      ...caster,
      activeSkillProgress: 0.75,
    },
    'stun',
  )
  const advancedCaster = advanceCombatantTimers(
    controlledCaster,
    BATTLE_CONFIG,
  )

  assert.equal(
    caster.resolvedActiveSkill.controlAccumulation.stun,
    'reset_and_pause',
  )
  assert.equal(controlledCaster.activeSkillProgress, 0)
  assert.equal(advancedCaster.activeSkillProgress, 0)
})

test('continue policy preserves and advances its skill gauge', () => {
  const caster = createCaster('shield_bash')
  const controlledCaster = applyControl(
    {
      ...caster,
      activeSkillProgress: 0.75,
    },
    'stun',
  )
  const advancedCaster = advanceCombatantTimers(
    controlledCaster,
    BATTLE_CONFIG,
  )

  assert.equal(
    caster.resolvedActiveSkill.controlAccumulation.stun,
    'continue',
  )
  assert.equal(controlledCaster.activeSkillProgress, 0.75)
  assert.ok(advancedCaster.activeSkillProgress > 0.75)
})

test('final control ending applies the configured recovery interval', () => {
  const caster = createCaster('shield_bash')
  const advancedCaster = advanceCombatantTimers(
    {
      ...caster,
      statuses: [],
    },
    BATTLE_CONFIG,
    true,
  )

  assert.equal(
    advancedCaster.actionLockRemainingSeconds,
    BATTLE_CONFIG.controlRecoveryActionIntervalSeconds,
  )
})
