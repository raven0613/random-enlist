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
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

function createResolvedSkill(
  effects: ResolvedActiveSkillConfig['effects'],
): ResolvedActiveSkillConfig {
  return {
    id: 'test_skill',
    displayName: '測試技能',
    iconId: 'test_skill',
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

function createExecutorState() {
  const state = createBattleState(
    createBattleSetup(
      [
        createCombatantSetup({
          instanceId: 'caster',
          positionX: 40,
          stats: {
            health: 500,
            attack: 100,
            defense: 0,
          },
        }),
        createCombatantSetup({
          instanceId: 'ally',
          positionX: 38,
        }),
      ],
      [
        createCombatantSetup({
          instanceId: 'target',
          teamId: 'enemy',
          positionX: 44,
          stats: {
            health: 500,
            defense: 0,
          },
        }),
        createCombatantSetup({
          instanceId: 'other-target',
          teamId: 'enemy',
          positionX: 45,
          stats: {
            health: 500,
            defense: 0,
          },
        }),
      ],
    ),
    BATTLE_CONFIG,
  )

  return {
    ...state,
    combatants: state.combatants.map((combatant) => {
      if (combatant.instanceId === 'caster') {
        return {
          ...combatant,
          currentHealth: 250,
        }
      }

      if (combatant.instanceId === 'other-target') {
        return {
          ...combatant,
          currentHealth: 200,
        }
      }

      return combatant
    }),
  }
}

function execute(
  skill: ResolvedActiveSkillConfig,
  maximumEffectExecutions: number =
    BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
  reverseCombatants = false,
) {
  const state = createExecutorState()

  return executeSkillEffects({
    actionId: 'action:1',
    battleConfig: {
      ...BATTLE_CONFIG,
      maximumSkillEffectExecutionsPerStep:
        maximumEffectExecutions,
    },
    battleId: 'test-battle',
    castId: 'cast:1',
    combatants: reverseCombatants
      ? [...state.combatants].reverse()
      : state.combatants,
    deliveryDirection: null,
    hitTargetIds: [],
    nextEffectSequence: 1,
    resolvedSkill: skill,
    selectedTargetId: 'target',
    simulationTimeSeconds: 12,
    sourceAttackPower: 100,
    sourceId: 'caster',
    trigger: 'cast_complete',
  })
}

test('executes multiple common effects in configured order and records unified damage results', () => {
  const skill = createResolvedSkill([
    {
      effectId: 'main_damage',
      trigger: 'cast_complete',
      target: {
        type: 'selected_target',
      },
      type: 'damage',
      damageMultiplier: 1,
    },
    {
      effectId: 'stun',
      trigger: 'cast_complete',
      target: {
        type: 'selected_target',
      },
      type: 'apply_status',
      status: {
        statusId: 'stun',
        tags: ['control', 'debuff'],
        durationSeconds: 1,
        maximumStacks: 1,
        stackingGroup: 'stun',
        stackingScope: 'per_source_target',
        stackingPolicy: 'independent',
        sourceDeathPolicy: 'persist',
        payload: {
          type: 'control',
          controlType: 'stun',
        },
      },
    },
  ])
  const result = execute(skill)
  const target = result.combatants.find(
    ({ instanceId }) => instanceId === 'target',
  )

  assert.ok(target)
  assert.equal(target.currentHealth, 400)
  assert.deepEqual(target.statuses[0]?.payload, {
    type: 'control',
    controlType: 'stun',
  })
  assert.deepEqual(
    result.events.map(({ type }) => type),
    ['damage', 'status_applied'],
  )
  assert.deepEqual(result.context.damageResults, [{
    actionId: 'action:1',
    sourceId: 'caster',
    targetId: 'target',
    kind: 'active_skill',
    damageSource: {
      type: 'active_skill',
      activeSkillId: skill.id,
    },
    rawDamage: 100,
    finalDamage: 100,
    shieldAbsorbed: 0,
    actualHealthDamage: 100,
    defeated: false,
  }])
})

test('selects nearby enemies and evaluates a typed condition per target', () => {
  const skill = createResolvedSkill([
    {
      effectId: 'conditional_area',
      trigger: 'cast_complete',
      condition: {
        type: 'target_health_ratio_below',
        ratio: 0.5,
      },
      target: {
        type: 'nearby_enemies',
        center: 'source',
        radius: 10,
        distanceMeasurement: 'edges',
      },
      type: 'damage',
      damageMultiplier: 0.5,
    },
  ])
  const result = execute(skill)
  const fullHealthTarget = result.combatants.find(
    ({ instanceId }) => instanceId === 'target',
  )
  const woundedTarget = result.combatants.find(
    ({ instanceId }) => instanceId === 'other-target',
  )
  const ally = result.combatants.find(
    ({ instanceId }) => instanceId === 'ally',
  )

  assert.equal(fullHealthTarget?.currentHealth, 500)
  assert.equal(woundedTarget?.currentHealth, 150)
  assert.equal(ally?.currentHealth, ally?.stats.health)
})

test('queues after-damage effects after primary effects and reads actual health damage', () => {
  const skill = createResolvedSkill([
    {
      effectId: 'main_damage',
      trigger: 'cast_complete',
      target: {
        type: 'selected_target',
      },
      type: 'damage',
      damageMultiplier: 1,
    },
    {
      effectId: 'primary_control',
      trigger: 'cast_complete',
      target: {
        type: 'selected_target',
      },
      type: 'apply_status',
      status: {
        statusId: 'stun',
        tags: ['control', 'debuff'],
        durationSeconds: 1,
        maximumStacks: 1,
        stackingGroup: 'stun',
        stackingScope: 'per_source_target',
        stackingPolicy: 'independent',
        sourceDeathPolicy: 'persist',
        payload: {
          type: 'control',
          controlType: 'stun',
        },
      },
    },
    {
      effectId: 'damage_heal',
      trigger: 'after_damage',
      condition: {
        type: 'actual_health_damage_greater_than',
        amount: 0,
      },
      target: {
        type: 'source',
      },
      type: 'heal_max_health_ratio',
      maxHealthRatio: 0.1,
    },
  ])
  const result = execute(skill)
  const caster = result.combatants.find(
    ({ instanceId }) => instanceId === 'caster',
  )

  assert.equal(caster?.currentHealth, 300)
  assert.deepEqual(
    result.events.map(({ type }) => type),
    ['damage', 'status_applied', 'healing'],
  )
})

test('uses stable target identifiers instead of combatant array order', () => {
  const skill = createResolvedSkill([
    {
      effectId: 'team_modifier',
      trigger: 'cast_complete',
      target: {
        type: 'all_allies',
      },
      type: 'apply_status',
      status: {
        statusId: 'team_attack',
        tags: ['buff'],
        durationSeconds: 1,
        maximumStacks: 1,
        stackingGroup: 'team_attack',
        stackingScope: 'per_source_target',
        stackingPolicy: 'independent',
        sourceDeathPolicy: 'persist',
        payload: {
          type: 'attribute_modifier',
          attribute: 'attack',
          layer: 'test',
          operation: 'additive',
          ratio: 0.1,
        },
      },
    },
  ])
  const result = execute(
    skill,
    BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    true,
  )

  assert.deepEqual(
    result.combatants
      .flatMap(({ statuses }) => statuses)
      .map(({ targetId }) => targetId),
    ['ally', 'caster'],
  )
})

test('throws contextual error when a recursive effect chain exceeds the per-step limit', () => {
  const skill = createResolvedSkill([
    {
      effectId: 'initial_damage',
      trigger: 'cast_complete',
      target: {
        type: 'selected_target',
      },
      type: 'damage',
      damageMultiplier: 0.1,
    },
    {
      effectId: 'recursive_damage',
      trigger: 'after_damage',
      target: {
        type: 'hit_targets',
      },
      type: 'damage',
      damageMultiplier: 0.1,
    },
  ])

  assert.throws(
    () => execute(skill, 3),
    /test_skill.*caster.*initial_damage.*recursive_damage/i,
  )
})
