import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  ResolvedActiveSkillConfig,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import {
  executeSkillEffects,
} from '../../../src/service/combat/skills/executeSkillEffects.ts'
import {
  executeBasicAttackReceivedEffects,
} from '../../../src/service/combat/skills/executeBasicAttackReceivedEffects.ts'
import {
  advanceBattleStatuses,
} from '../../../src/service/combat/statuses/advanceBattleStatuses.ts'
import {
  executeStatusLifecycleTriggers,
} from '../../../src/service/combat/statuses/executeStatusLifecycleTriggers.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

function createResolvedSkill(
  effects: ResolvedActiveSkillConfig['effects'],
): ResolvedActiveSkillConfig {
  return {
    id: 'status_trigger_test',
    displayName: '狀態觸發測試',
    iconId: 'status_trigger_test',
    level: 1,
    branch: null,
    cooldownSeconds: 10,
    castSeconds: 0,
    targeting: {
      castRangeRatio: 1,
      priority: 'nearest_enemy',
      lockStrategy: 'per_action',
    },
    controlAccumulation: {
      stun: 'continue',
      sleep: 'continue',
    },
    delivery: {
      type: 'instant',
    },
    effects,
  }
}

function createCombatants() {
  return createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'caster',
        stats: {
          health: 500,
          attack: 100,
          defense: 0,
        },
      })],
      [createCombatantSetup({
        instanceId: 'target',
        teamId: 'enemy',
        stats: {
          health: 500,
          defense: 0,
        },
      })],
    ),
    BATTLE_CONFIG,
  ).combatants.map((combatant) =>
    combatant.instanceId === 'caster'
      ? {
          ...combatant,
          currentHealth: 250,
        }
      : combatant
  )
}

function execute(
  skill: ResolvedActiveSkillConfig,
) {
  return executeSkillEffects({
    actionId: 'action:1',
    battleConfig: BATTLE_CONFIG,
    battleId: 'test-battle',
    castId: 'cast:1',
    combatants: createCombatants(),
    deliveryDirection: null,
    hitTargetIds: [],
    nextEffectSequence: 2,
    resolvedSkill: skill,
    selectedTargetId: 'target',
    simulationTimeSeconds: 1,
    sourceAttackPower: 100,
    sourceId: 'caster',
    trigger: 'cast_complete',
  })
}

test('queues the maximum-stack trigger in the same effect pipeline', () => {
  const skill = createResolvedSkill([
    {
      effectId: 'apply_mark',
      trigger: 'cast_complete',
      target: {
        type: 'selected_target',
      },
      type: 'apply_status',
      status: {
        statusId: 'test_mark',
        tags: ['debuff'],
        durationSeconds: 1,
        maximumStacks: 1,
        stackingGroup: 'test_mark',
        stackingScope: 'per_source_target',
        stackingPolicy: 'stack_by_source',
        sourceDeathPolicy: 'persist',
        payload: {
          type: 'attribute_modifier',
          attribute: 'defense',
          layer: 'test_mark',
          operation: 'additive',
          ratio: -0.1,
        },
      },
    },
    {
      effectId: 'maximum_stack_damage',
      trigger: 'status_reaches_max_stacks',
      triggerStatusId: 'test_mark',
      target: {
        type: 'hit_targets',
      },
      type: 'damage',
      damageMultiplier: 0.25,
    },
  ])
  const result = execute(skill)
  const target = result.combatants.find(
    ({ instanceId }) => instanceId === 'target',
  )

  assert.equal(target?.currentHealth, 475)
  assert.deepEqual(
    result.events.map(({ type }) => type),
    ['status_applied', 'damage'],
  )
})

test('periodic and expiry triggers reuse the saved skill snapshot', () => {
  const skill = createResolvedSkill([
    {
      effectId: 'apply_timed_status',
      trigger: 'cast_complete',
      target: {
        type: 'selected_target',
      },
      type: 'apply_status',
      status: {
        statusId: 'timed_status',
        tags: ['debuff', 'damage_over_time'],
        durationSeconds: BATTLE_CONFIG.fixedStepSeconds,
        maximumStacks: 1,
        stackingGroup: 'timed_status',
        stackingScope: 'per_source_target',
        stackingPolicy: 'refresh_by_source',
        sourceDeathPolicy: 'persist',
        payload: {
          type: 'periodic_damage',
          intervalSeconds: BATTLE_CONFIG.fixedStepSeconds,
          damageMultiplierPerTick: 0,
        },
      },
    },
    {
      effectId: 'tick_heal',
      trigger: 'periodic_tick',
      triggerStatusId: 'timed_status',
      target: {
        type: 'source',
      },
      type: 'heal_max_health_ratio',
      maxHealthRatio: 0.1,
    },
    {
      effectId: 'expiry_heal',
      trigger: 'status_expired',
      triggerStatusId: 'timed_status',
      target: {
        type: 'source',
      },
      type: 'heal_max_health_ratio',
      maxHealthRatio: 0.1,
    },
  ])
  const application = execute(skill)
  const advanced = advanceBattleStatuses({
    battleConfig: BATTLE_CONFIG,
    combatants: application.combatants,
    elapsedSeconds: BATTLE_CONFIG.fixedStepSeconds,
  })
  const triggered = executeStatusLifecycleTriggers({
    battleConfig: BATTLE_CONFIG,
    battleId: 'test-battle',
    combatants: advanced.combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    nextEffectSequence: application.nextEffectSequence,
    triggers: advanced.triggers,
  })
  const caster = triggered.combatants.find(
    ({ instanceId }) => instanceId === 'caster',
  )

  assert.equal(caster?.currentHealth, 350)
  assert.deepEqual(
    triggered.events.map(({ type }) => type),
    ['healing', 'healing'],
  )
})

test('received basic attacks trigger effects owned by the defender', () => {
  const reactiveSkill = createResolvedSkill([{
    effectId: 'retaliation_heal',
    trigger: 'source_hit_by_basic',
    target: {
      type: 'source',
    },
    type: 'heal_max_health_ratio',
    maxHealthRatio: 0.1,
  }])
  const combatants = createCombatants().map((combatant) =>
    combatant.instanceId === 'target'
      ? {
          ...combatant,
          currentHealth: 200,
          resolvedActiveSkill: reactiveSkill,
        }
      : combatant
  )
  const result = executeBasicAttackReceivedEffects({
    attackerId: 'caster',
    battleConfig: BATTLE_CONFIG,
    battleId: 'test-battle',
    combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    nextEffectSequence: 1,
    simulationTimeSeconds: 1,
    targetId: 'target',
  })
  const target = result.combatants.find(
    ({ instanceId }) => instanceId === 'target',
  )

  assert.equal(target?.currentHealth, 250)
  assert.deepEqual(
    result.events.map(({ type }) => type),
    ['healing'],
  )
})
