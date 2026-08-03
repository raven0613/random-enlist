import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  ActiveSkillBranch,
  ActiveSkillId,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import {
  resolveActiveSkillConfig,
} from '../../../src/service/combat/skills/resolveActiveSkillConfig.ts'
import {
  executeSkillEffects,
} from '../../../src/service/combat/skills/executeSkillEffects.ts'
import {
  executeBasicAttackReceivedEffects,
} from '../../../src/service/combat/skills/executeBasicAttackReceivedEffects.ts'
import {
  selectActiveSkillTarget,
} from '../../../src/service/combat/battle/selectActiveSkillTarget.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

const ROUTE_CASTER_ATTACK = 100

function createRouteState(
  skillId: ActiveSkillId,
  branch: ActiveSkillBranch,
  enemyHealth = 2_000,
) {
  const state = createBattleState(
    createBattleSetup(
      [
        createCombatantSetup({
          instanceId: 'caster',
          activeSkillId: skillId,
          activeSkillLevel: 8,
          activeSkillBranch: branch,
          positionX: 30,
          stats: {
            health: 600,
            attack: ROUTE_CASTER_ATTACK,
            defense: 80,
          },
        }),
        createCombatantSetup({
          instanceId: 'ally-low',
          positionX: 24,
          stats: {
            health: 500,
            defense: 0,
          },
        }),
        createCombatantSetup({
          instanceId: 'ally-second',
          positionX: 26,
          stats: {
            health: 500,
            defense: 0,
          },
        }),
        createCombatantSetup({
          instanceId: 'ally-third',
          positionX: 28,
          stats: {
            health: 500,
            defense: 0,
          },
        }),
      ],
      [
        createCombatantSetup({
          instanceId: 'enemy-main',
          teamId: 'enemy',
          positionX: 40,
          stats: {
            health: enemyHealth,
            defense: 0,
          },
        }),
        createCombatantSetup({
          instanceId: 'enemy-path',
          teamId: 'enemy',
          positionX: 35,
          stats: {
            health: enemyHealth,
            defense: 0,
          },
        }),
        createCombatantSetup({
          instanceId: 'enemy-nearby',
          teamId: 'enemy',
          positionX: 44,
          stats: {
            health: enemyHealth,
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
      switch (combatant.instanceId) {
        case 'caster':
          return {
            ...combatant,
            currentHealth: 200,
            activeSkillProgress: 0,
          }
        case 'ally-low':
          return {
            ...combatant,
            currentHealth: 50,
          }
        case 'ally-second':
          return {
            ...combatant,
            currentHealth: 150,
          }
        case 'ally-third':
          return {
            ...combatant,
            currentHealth: 250,
          }
        default:
          return combatant
      }
    }),
  }
}

function executeRoute(
  skillId: ActiveSkillId,
  branch: ActiveSkillBranch,
  selectedTargetId: string,
  enemyHealth = 2_000,
) {
  const state = createRouteState(
    skillId,
    branch,
    enemyHealth,
  )
  return executeRouteFromState(state, selectedTargetId)
}

function executeRouteFromState(
  state: ReturnType<typeof createRouteState>,
  selectedTargetId: string,
) {
  const caster = state.combatants.find(
    ({ instanceId }) => instanceId === 'caster',
  )

  assert.ok(caster)

  return executeSkillEffects({
    actionId: 'route-action',
    battleConfig: BATTLE_CONFIG,
    battleId: 'route-test',
    castId: 'route-cast',
    combatants: state.combatants,
    deliveryDirection: null,
    hitTargetIds: [],
    nextEffectSequence: 1,
    resolvedSkill: caster.resolvedActiveSkill,
    selectedTargetId,
    simulationTimeSeconds: 1,
    sourceAttackPower: caster.stats.attack,
    sourceDefensePower: caster.stats.defense,
    sourceHealingPower: caster.stats.attack,
    sourceId: caster.instanceId,
    trigger: 'cast_complete',
  })
}

function getCombatant(
  result: ReturnType<typeof executeRoute>,
  instanceId: string,
) {
  const combatant = result.combatants.find(
    (candidate) => candidate.instanceId === instanceId,
  )

  assert.ok(combatant)
  return combatant
}

test('emergency heal level-eight routes respectively prevent death, heal the group, and refund cooldown', () => {
  const rescue = executeRoute(
    'emergency_heal',
    'A',
    'ally-low',
  )
  const group = executeRoute(
    'emergency_heal',
    'B',
    'ally-low',
  )
  const rapid = executeRoute(
    'emergency_heal',
    'C',
    'ally-low',
  )

  assert.ok(
    getCombatant(rescue, 'ally-low').statuses.some(
      ({ payload }) =>
        payload.type === 'shield'
        && payload.lethalProtectionId !== undefined,
    ),
  )
  assert.ok(
    group.events.filter(({ type }) => type === 'healing').length
      > rescue.events.filter(({ type }) => type === 'healing').length,
  )
  assert.ok(
    getCombatant(rapid, 'caster').activeSkillProgress
      > getCombatant(rescue, 'caster').activeSkillProgress,
  )
})

test('shield bash level-eight routes respectively collide, protect an ally, and damage the charge path', () => {
  const heavy = executeRoute(
    'shield_bash',
    'A',
    'enemy-main',
  )
  const guardian = executeRoute(
    'shield_bash',
    'B',
    'enemy-main',
  )
  const breakthrough = executeRoute(
    'shield_bash',
    'C',
    'enemy-main',
  )

  assert.ok(
    getCombatant(heavy, 'enemy-nearby').currentHealth < 2_000,
  )
  assert.ok(
    getCombatant(guardian, 'ally-low').statuses.some(
      ({ payload }) => payload.type === 'shield',
    ),
  )
  assert.equal(
    getCombatant(guardian, 'enemy-nearby').currentHealth,
    2_000,
  )
  assert.ok(
    getCombatant(breakthrough, 'enemy-path').currentHealth
      < 2_000,
  )
})

test('breakthrough shield bash still hits its final target when the path is empty', () => {
  const state = createRouteState('shield_bash', 'C')
  const isolatedState = {
    ...state,
    combatants: state.combatants.filter(
      ({ instanceId }) =>
        instanceId !== 'enemy-path'
        && instanceId !== 'enemy-nearby',
    ),
  }
  const result = executeRouteFromState(
    isolatedState,
    'enemy-main',
  )

  assert.ok(
    getCombatant(result, 'enemy-main').currentHealth < 2_000,
  )
})

test('breakthrough targeting falls back to the nearest enemy when no route crosses another enemy', () => {
  const state = createRouteState('shield_bash', 'C')
  const combatants = state.combatants
    .filter(
      ({ instanceId }) =>
        instanceId !== 'enemy-path'
        && instanceId !== 'enemy-nearby',
    )
    .map((combatant) =>
      combatant.instanceId === 'enemy-main'
        ? {
            ...combatant,
            positionX: 40,
          }
        : combatant
    )
    .concat(
      state.combatants
        .filter(
          ({ instanceId }) =>
            instanceId === 'enemy-nearby',
        )
        .map((combatant) => ({
          ...combatant,
          positionX: 25,
        })),
    )
  const caster = combatants.find(
    ({ instanceId }) => instanceId === 'caster',
  )

  assert.ok(caster)

  const target = selectActiveSkillTarget(
    caster,
    combatants,
    caster.resolvedActiveSkill,
    BATTLE_CONFIG,
  )

  assert.equal(target?.instanceId, 'enemy-nearby')
})

test('expose thrust level-eight routes respectively add strikes, execute low health, and enter parry', () => {
  const routeSignatures = (['A', 'B', 'C'] as const).map(
    (branch) => {
      const skill = resolveActiveSkillConfig({
        branch,
        level: 8,
        skillId: 'expose_thrust',
      })

      return JSON.stringify({
        castSeconds: skill.castSeconds,
        conditionalCast: skill.conditionalCast,
        effects: skill.effects,
      })
    },
  )
  const parry = executeRoute(
    'expose_thrust',
    'C',
    'enemy-main',
  )

  assert.equal(new Set(routeSignatures).size, 3)
  assert.ok(
    getCombatant(parry, 'caster').statuses.some(
      ({ statusId }) => statusId === 'expose_parry',
    ),
  )
})

test('expose thrust parry counters once, slows the attacker, and then expires', () => {
  const parry = executeRoute(
    'expose_thrust',
    'C',
    'enemy-main',
  )
  const enemyBeforeCounter = parry.combatants.find(
    ({ instanceId }) => instanceId === 'enemy-main',
  )

  assert.ok(enemyBeforeCounter)
  const firstCounter = executeBasicAttackReceivedEffects({
    attackerId: 'enemy-main',
    battleConfig: BATTLE_CONFIG,
    battleId: 'route-test',
    combatants: parry.combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    nextEffectSequence: parry.nextEffectSequence,
    simulationTimeSeconds: 2,
    targetId: 'caster',
  })
  const enemyAfterCounter = firstCounter.combatants.find(
    ({ instanceId }) => instanceId === 'enemy-main',
  )
  const casterAfterCounter = firstCounter.combatants.find(
    ({ instanceId }) => instanceId === 'caster',
  )

  assert.ok(enemyAfterCounter)
  assert.ok(casterAfterCounter)
  assert.ok(
    enemyAfterCounter.currentHealth
      < enemyBeforeCounter.currentHealth,
  )
  assert.ok(
    enemyAfterCounter.statuses.some(
      ({ statusId }) => statusId === 'expose_counter_slow',
    ),
  )
  assert.ok(
    casterAfterCounter.statuses.every(
      ({ statusId }) => statusId !== 'expose_parry',
    ),
  )

  const secondCounter = executeBasicAttackReceivedEffects({
    attackerId: 'enemy-main',
    battleConfig: BATTLE_CONFIG,
    battleId: 'route-test',
    combatants: firstCounter.combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    nextEffectSequence: firstCounter.nextEffectSequence,
    simulationTimeSeconds: 3,
    targetId: 'caster',
  })

  assert.equal(
    secondCounter.combatants.find(
      ({ instanceId }) => instanceId === 'enemy-main',
    )?.currentHealth,
    enemyAfterCounter.currentHealth,
  )
})

test('whirlwind level-eight routes respectively maximize damage, sustain the caster, and pull-control enemies', () => {
  const gale = executeRoute(
    'whirlwind_slash',
    'A',
    'enemy-main',
  )
  const blood = executeRoute(
    'whirlwind_slash',
    'B',
    'enemy-main',
  )
  const gatherSkill = resolveActiveSkillConfig({
    branch: 'C',
    level: 8,
    skillId: 'whirlwind_slash',
  })
  const gatherDamage = gatherSkill.effects.find(
    ({ effectId }) => effectId === 'whirlwind_damage',
  )

  assert.equal(gatherDamage?.type, 'damage')
  if (gatherDamage?.type !== 'damage') {
    throw new Error('Missing whirlwind damage effect')
  }
  const gather = executeRoute(
    'whirlwind_slash',
    'C',
    'enemy-main',
    gatherDamage.damageMultiplier * ROUTE_CASTER_ATTACK * 2,
  )
  const getFinalDamage = (
    result: ReturnType<typeof executeRoute>,
  ) => result.events.reduce(
    (total, event) =>
      event.type === 'damage'
      && event.targetId === 'enemy-main'
        ? total + event.finalDamage
        : total,
    0,
  )

  assert.ok(getFinalDamage(gale) > getFinalDamage(blood))
  assert.ok(getCombatant(blood, 'caster').currentHealth > 200)
  assert.ok(
    getCombatant(gather, 'enemy-nearby').positionX < 44,
  )
  assert.ok(
    getCombatant(gather, 'enemy-main').statuses.some(
      ({ statusId }) =>
        statusId === 'whirlwind_slow'
        || statusId === 'stun',
    ),
  )
})
