import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  ResolvedActiveSkillConfig,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  applyDamage,
} from '../../../src/service/combat/battle/applyCombatDamage.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import {
  executeSkillEffects,
} from '../../../src/service/combat/skills/executeSkillEffects.ts'
import {
  advanceBattleStatuses,
} from '../../../src/service/combat/statuses/advanceBattleStatuses.ts'
import type {
  CombatantState,
} from '../../../src/service/combat/battle/combatTypes.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

function createSkill(
  effects: ResolvedActiveSkillConfig['effects'],
): ResolvedActiveSkillConfig {
  return {
    id: 'test_skill',
    displayName: '測試技能',
    iconId: 'test_skill',
    level: 8,
    branch: 'A',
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

function createState() {
  const state = createBattleState(
    createBattleSetup(
      [
        createCombatantSetup({
          instanceId: 'caster',
          positionX: 30,
          stats: {
            health: 500,
            attack: 100,
            defense: 80,
          },
        }),
        createCombatantSetup({
          instanceId: 'ally',
          positionX: 26,
          stats: {
            health: 400,
            defense: 0,
          },
        }),
      ],
      [
        createCombatantSetup({
          instanceId: 'target',
          teamId: 'enemy',
          positionX: 40,
          stats: {
            health: 1_000,
            defense: 0,
          },
        }),
        createCombatantSetup({
          instanceId: 'nearby-target',
          teamId: 'enemy',
          positionX: 44,
          stats: {
            health: 1_000,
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
          currentHealth: 200,
          activeSkillProgress: 0.2,
        }
      }

      if (combatant.instanceId === 'ally') {
        return {
          ...combatant,
          currentHealth: 100,
        }
      }

      return combatant
    }),
  }
}

function execute(
  skill: ResolvedActiveSkillConfig,
  combatants: readonly CombatantState[] =
    createState().combatants,
) {
  return executeSkillEffects({
    actionId: 'action:1',
    battleConfig: BATTLE_CONFIG,
    battleId: 'melee-support-test',
    castId: 'cast:1',
    combatants,
    deliveryDirection: null,
    hitTargetIds: [],
    nextEffectSequence: 1,
    resolvedSkill: skill,
    selectedTargetId: 'target',
    simulationTimeSeconds: 1,
    sourceAttackPower: 100,
    sourceDefensePower: 80,
    sourceHealingPower: 100,
    sourceId: 'caster',
    trigger: 'cast_complete',
  })
}

test('attack-scaled healing and periodic healing use the saved healing power', () => {
  const skill = createSkill([
    {
      effectId: 'direct_heal',
      trigger: 'cast_complete',
      target: {
        type: 'lowest_health_ally',
        excludeSource: false,
        fallbackToSource: true,
      },
      type: 'heal',
      amountMultiplier: 1.8,
    },
    {
      effectId: 'regeneration',
      trigger: 'cast_complete',
      target: {
        type: 'lowest_health_ally',
        excludeSource: false,
        fallbackToSource: true,
      },
      type: 'apply_status',
      status: {
        statusId: 'regeneration',
        tags: ['buff'],
        durationSeconds: 4,
        maximumStacks: 1,
        stackingGroup: 'regeneration',
        stackingScope: 'per_source_target',
        stackingPolicy: 'refresh_by_source',
        sourceDeathPolicy: 'persist',
        payload: {
          type: 'periodic_heal',
          intervalSeconds: 1,
          healingMultiplierPerTick: 0.15,
        },
      },
    },
  ])
  const result = execute(skill)
  const ally = result.combatants.find(
    ({ instanceId }) => instanceId === 'ally',
  )

  assert.equal(ally?.currentHealth, 280)
  assert.equal(
    ally?.statuses[0]?.snapshot.sourceHealingPower,
    100,
  )
  const directHealingEvent = result.events.find(
    (event) => event.type === 'healing',
  )
  const periodicResult = advanceBattleStatuses({
    battleConfig: BATTLE_CONFIG,
    combatants: result.combatants,
    elapsedSeconds: 1,
  })
  const periodicHealingEvent = periodicResult.events.find(
    (event) => event.type === 'healing',
  )

  assert.deepEqual(directHealingEvent?.effectSource, {
    type: 'active_skill',
    activeSkillId: skill.id,
  })
  assert.deepEqual(periodicHealingEvent?.effectSource, {
    type: 'active_skill',
    activeSkillId: skill.id,
  })
})

test('a defense-scaled shield absorbs damage and its lethal protection is consumed once per battle', () => {
  const shieldSkill = createSkill([{
    effectId: 'rescue_shield',
    trigger: 'cast_complete',
    target: {
      type: 'lowest_health_ally',
      excludeSource: false,
      fallbackToSource: true,
    },
    type: 'apply_status',
    status: {
      statusId: 'rescue_shield',
      tags: ['buff'],
      durationSeconds: 4,
      maximumStacks: 1,
      stackingGroup: 'rescue_shield',
      stackingScope: 'per_source_target',
      stackingPolicy: 'replace',
      sourceDeathPolicy: 'persist',
      payload: {
        type: 'shield',
        amountMultiplier: 1,
        scalingAttribute: 'defense',
        lethalProtectionId: 'rescue_once',
      },
    },
  }])
  const shielded = execute(shieldSkill)
  const shieldEvent = shielded.events.find(
    (event) => event.type === 'shield_applied',
  )

  assert.ok(shieldEvent)
  assert.equal(shieldEvent.amount, 80)
  assert.deepEqual(shieldEvent.effectSource, {
    type: 'active_skill',
    activeSkillId: shieldSkill.id,
  })
  const firstHit = applyDamage(
    shielded.combatants,
    {
      actionId: 'first-lethal-hit',
      sourceId: 'target',
      targetId: 'ally',
      kind: 'active_skill',
      rawDamage: 1_000,
    },
    BATTLE_CONFIG,
  )
  const protectedAlly = firstHit.combatants.find(
    ({ instanceId }) => instanceId === 'ally',
  )

  assert.equal(firstHit.damageResult?.shieldAbsorbed, 80)
  assert.equal(protectedAlly?.currentHealth, 1)
  assert.equal(protectedAlly?.isAlive, true)
  assert.deepEqual(
    protectedAlly?.consumedBattleMechanicIds,
    ['rescue_once'],
  )

  const shieldedAgain = execute(
    shieldSkill,
    firstHit.combatants,
  )
  const secondHit = applyDamage(
    shieldedAgain.combatants,
    {
      actionId: 'second-lethal-hit',
      sourceId: 'target',
      targetId: 'ally',
      kind: 'active_skill',
      rawDamage: 1_000,
    },
    BATTLE_CONFIG,
  )

  assert.equal(
    secondHit.combatants.find(
      ({ instanceId }) => instanceId === 'ally',
    )?.isAlive,
    false,
  )
})

test('after-skill-damage healing uses actual health damage and one source-attack cap', () => {
  const skill = createSkill([
    {
      effectId: 'area_damage',
      trigger: 'cast_complete',
      target: {
        type: 'nearby_enemies',
        center: 'source',
        radius: 20,
        distanceMeasurement: 'edges',
      },
      type: 'damage',
      damageMultiplier: 1,
    },
    {
      effectId: 'damage_healing',
      trigger: 'after_skill_damage',
      target: {
        type: 'source',
      },
      type: 'heal_from_damage',
      actualHealthDamageRatio: 0.5,
      maximumSourceAttackMultiplier: 0.75,
    },
  ])
  const result = execute(skill)
  const caster = result.combatants.find(
    ({ instanceId }) => instanceId === 'caster',
  )

  assert.equal(caster?.currentHealth, 275)
})

test('cooldown refund supports fixed seconds and a cooldown ratio without exceeding ready', () => {
  const fixedRefund = execute(createSkill([{
    effectId: 'fixed_refund',
    trigger: 'cast_complete',
    target: {
      type: 'source',
    },
    type: 'refund_active_skill_cooldown',
    refund: {
      type: 'seconds',
      seconds: 1.5,
    },
  }]))
  const ratioRefund = execute(
    createSkill([{
      effectId: 'ratio_refund',
      trigger: 'cast_complete',
      target: {
        type: 'source',
      },
      type: 'refund_active_skill_cooldown',
      refund: {
        type: 'cooldown_ratio',
        ratio: 0.5,
      },
    }]),
    fixedRefund.combatants,
  )
  const caster = ratioRefund.combatants.find(
    ({ instanceId }) => instanceId === 'caster',
  )

  assert.equal(caster?.activeSkillProgress, 0.85)
})

test('hit-count status applications create capped mitigation stacks once after area damage', () => {
  const skill = createSkill([
    {
      effectId: 'area_damage',
      trigger: 'cast_complete',
      target: {
        type: 'nearby_enemies',
        center: 'source',
        radius: 20,
        distanceMeasurement: 'edges',
      },
      type: 'damage',
      damageMultiplier: 0.1,
    },
    {
      effectId: 'group_guard',
      trigger: 'after_skill_damage',
      target: {
        type: 'source',
      },
      type: 'apply_status',
      applicationsPerTarget: {
        type: 'hit_count',
        maximum: 3,
      },
      status: {
        statusId: 'group_guard',
        tags: ['buff'],
        durationSeconds: 3,
        maximumStacks: 3,
        stackingGroup: 'group_guard',
        stackingScope: 'per_source_target',
        stackingPolicy: 'stack_by_source',
        sourceDeathPolicy: 'persist',
        payload: {
          type: 'attribute_modifier',
          attribute: 'damage_taken',
          layer: 'group_guard',
          operation: 'additive',
          ratio: -0.08,
        },
      },
    },
  ])
  const result = execute(skill)
  const guard = result.combatants.find(
    ({ instanceId }) => instanceId === 'caster',
  )?.statuses.find(({ statusId }) => statusId === 'group_guard')

  assert.equal(guard?.stacks, 2)
})
