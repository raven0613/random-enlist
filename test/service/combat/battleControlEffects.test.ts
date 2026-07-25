import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ACTIVE_SKILLS,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  advanceCombatantTimers,
} from '../../../src/service/combat/battle/advanceCombatantTimers.ts'
import {
  advanceControlEffects,
  applyControlEffect,
  removeSleepAfterDamage,
} from '../../../src/service/combat/battle/controlEffects.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import type {
  ControlEffect,
} from '../../../src/service/combat/battle/combatTypes.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

function createControl(
  id: string,
  type: ControlEffect['type'],
  remainingSeconds: number,
): ControlEffect {
  return {
    id,
    type,
    sourceId: 'source',
    remainingSeconds,
  }
}

test('same-type controls keep independent durations instead of refreshing each other', () => {
  const controls = [
    createControl('long', 'stun', 0.5),
    createControl('short', 'stun', 0.3),
  ]
  const afterShortExpires = advanceControlEffects(controls, 0.3)

  assert.deepEqual(
    afterShortExpires.map(({ id }) => id),
    ['long'],
  )
  assert.ok(afterShortExpires[0].remainingSeconds > 0)
})

test('positive final damage removes every sleep instance while zero damage does not', () => {
  const controls = [
    createControl('sleep-a', 'sleep', 1),
    createControl('stun-a', 'stun', 1),
    createControl('sleep-b', 'sleep', 2),
  ]

  assert.equal(
    removeSleepAfterDamage(controls, 0).length,
    controls.length,
  )
  assert.deepEqual(
    removeSleepAfterDamage(controls, 1).map(({ type }) => type),
    ['stun'],
  )
})

test('reset-and-pause skill policy resets its gauge when the configured control is applied', () => {
  const skill = ACTIVE_SKILLS.find(
    ({ id }) => id === 'explosive_fireball',
  )

  assert.ok(skill)

  const state = createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'caster',
        activeSkillId: skill.id,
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

  const controlledCaster = applyControlEffect(
    {
      ...caster,
      activeSkillProgress: 0.75,
    },
    createControl('stun', 'stun', 1),
    skill,
  )

  assert.equal(
    skill.controlAccumulation.stun,
    'reset_and_pause',
  )
  assert.equal(controlledCaster.activeSkillProgress, 0)
  assert.equal(controlledCaster.controls.length, 1)
})

test('continue skill policy preserves its gauge when control is applied', () => {
  const skill = ACTIVE_SKILLS.find(
    ({ id }) => id === 'shield_bash',
  )

  assert.ok(skill)

  const state = createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'caster',
        activeSkillId: skill.id,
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

  const controlledCaster = applyControlEffect(
    {
      ...caster,
      activeSkillProgress: 0.75,
    },
    createControl('stun', 'stun', 1),
    skill,
  )

  assert.equal(skill.controlAccumulation.stun, 'continue')
  assert.equal(controlledCaster.activeSkillProgress, 0.75)
})

test('control recovery applies the configured action interval after the final control ends', () => {
  const state = createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'caster',
        activeSkillId: 'shield_bash',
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

  const continuedSkill = advanceCombatantTimers(
    {
      ...caster,
      controls: [
        createControl(
          'ending-stun',
          'stun',
          BATTLE_CONFIG.fixedStepSeconds,
        ),
      ],
    },
    BATTLE_CONFIG,
  )

  assert.equal(continuedSkill.controls.length, 0)
  assert.equal(
    continuedSkill.actionLockRemainingSeconds,
    BATTLE_CONFIG.controlRecoveryActionIntervalSeconds,
  )
  assert.ok(continuedSkill.activeSkillProgress > 0)
})

test('reset-and-pause control keeps the skill gauge stopped until control ends', () => {
  const skill = ACTIVE_SKILLS.find(
    ({ id }) => id === 'explosive_fireball',
  )

  assert.ok(skill)

  const state = createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'caster',
        activeSkillId: skill.id,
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

  const controlledCaster = applyControlEffect(
    {
      ...caster,
      activeSkillProgress: 0.75,
    },
    createControl('long-stun', 'stun', 1),
    skill,
  )
  const advancedCaster = advanceCombatantTimers(
    controlledCaster,
    BATTLE_CONFIG,
  )

  assert.equal(advancedCaster.activeSkillProgress, 0)
  assert.equal(advancedCaster.controls.length, 1)
})
