import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  ActiveSkillId,
} from '../../../src/configs/combat/activeSkills.ts'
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
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import {
  resolveProjectileImpact,
} from '../../../src/service/combat/battle/resolveProjectileImpact.ts'
import {
  executeSkillEffects,
} from '../../../src/service/combat/skills/executeSkillEffects.ts'
import {
  resolveActiveSkillConfig,
} from '../../../src/service/combat/skills/resolveActiveSkillConfig.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

function getSkill(skillId: ActiveSkillId) {
  return resolveActiveSkillConfig({
    branch: null,
    level: 1,
    skillId,
  })
}

function createEffectState() {
  return createBattleState(
    createBattleSetup(
      [
        createCombatantSetup({
          instanceId: 'caster',
          positionX: 40,
          stats: {
            attack: 100,
          },
        }),
        createCombatantSetup({
          instanceId: 'ally',
          positionX: 35,
        }),
      ],
      [
        createCombatantSetup({
          instanceId: 'target',
          teamId: 'enemy',
          positionX: 45,
          stats: {
            health: 1_000,
            attacksPerSecond: Number.EPSILON,
            movementSpeed: Number.EPSILON,
          },
        }),
        createCombatantSetup({
          instanceId: 'nearby-target',
          teamId: 'enemy',
          positionX: 46,
          stats: {
            health: 1_000,
            attacksPerSecond: Number.EPSILON,
            movementSpeed: Number.EPSILON,
          },
        }),
      ],
    ),
    BATTLE_CONFIG,
  )
}

function executeConfiguredSkill(
  combatants: ReturnType<typeof createEffectState>['combatants'],
  skillId: ActiveSkillId,
  selectedTargetId: string,
  trigger: 'cast_complete' | 'projectile_hit',
) {
  const caster = combatants.find(
    ({ instanceId }) => instanceId === 'caster',
  )

  assert.ok(caster)

  return executeSkillEffects({
    actionId: 'action:1',
    battleConfig: BATTLE_CONFIG,
    battleId: 'test-battle',
    castId: 'cast:1',
    combatants,
    deliveryDirection: trigger === 'projectile_hit' ? 1 : null,
    hitTargetIds:
      trigger === 'projectile_hit' ? [selectedTargetId] : [],
    nextEffectSequence: 1,
    resolvedSkill: getSkill(skillId),
    selectedTargetId,
    simulationTimeSeconds: 1,
    sourceAttackPower: caster.stats.attack,
    sourceId: caster.instanceId,
    trigger,
  })
}

test('emergency heal restores the selected injured ally without exceeding maximum health', () => {
  const state = createEffectState()
  const woundedCombatants = state.combatants.map((combatant) =>
    combatant.instanceId === 'ally'
      ? {
          ...combatant,
          currentHealth: 1,
        }
      : combatant
  )
  const resolution = executeConfiguredSkill(
    woundedCombatants,
    'emergency_heal',
    'ally',
    'cast_complete',
  )
  const healedAlly = resolution.combatants.find(
    ({ instanceId }) => instanceId === 'ally',
  )

  assert.ok(healedAlly)
  assert.ok(healedAlly.currentHealth > 1)
  assert.ok(healedAlly.currentHealth <= healedAlly.stats.health)
  const healingEvent = resolution.events.find(
    (event) => event.type === 'healing',
  )

  assert.ok(healingEvent)
  assert.deepEqual(healingEvent.effectSource, {
    type: 'active_skill',
    activeSkillId: 'emergency_heal',
  })
})

test('shield bash composes damage, a charge, and knockback', () => {
  const state = createEffectState()
  const resolution = executeConfiguredSkill(
    state.combatants,
    'shield_bash',
    'target',
    'cast_complete',
  )
  const target = resolution.combatants.find(
    ({ instanceId }) => instanceId === 'target',
  )

  assert.ok(target)
  assert.ok(target.currentHealth < target.stats.health)
  assert.equal(target.statuses.length, 0)
  assert.ok(target.positionX > 52)
})

test('whirlwind slash damages nearby enemies around its caster only', () => {
  const state = createBattleState(
    createBattleSetup(
      [
        createCombatantSetup({
          instanceId: 'caster',
          positionX: 40,
          activeSkillId: 'whirlwind_slash',
          stats: {
            attack: 100,
          },
        }),
        createCombatantSetup({
          instanceId: 'nearby-ally',
          positionX: 45,
        }),
      ],
      [
        createCombatantSetup({
          instanceId: 'selected-target',
          teamId: 'enemy',
          positionX: 47,
          stats: {
            health: 1_000,
          },
        }),
        createCombatantSetup({
          instanceId: 'nearby-target',
          teamId: 'enemy',
          positionX: 44,
          stats: {
            health: 1_000,
          },
        }),
        createCombatantSetup({
          instanceId: 'far-target',
          teamId: 'enemy',
          positionX: 60,
          stats: {
            health: 1_000,
          },
        }),
      ],
    ),
    BATTLE_CONFIG,
  )
  const resolution = executeConfiguredSkill(
    state.combatants,
    'whirlwind_slash',
    'selected-target',
    'cast_complete',
  )
  const getCombatant = (instanceId: string) => {
    const combatant = resolution.combatants.find(
      (candidate) => candidate.instanceId === instanceId,
    )

    assert.ok(combatant)
    return combatant
  }

  assert.ok(
    getCombatant('selected-target').currentHealth < 1_000,
  )
  assert.ok(
    getCombatant('nearby-target').currentHealth < 1_000,
  )
  assert.equal(getCombatant('far-target').currentHealth, 1_000)
  assert.equal(
    getCombatant('nearby-ally').currentHealth,
    getCombatant('nearby-ally').stats.health,
  )
})

test('damage wakes a sleeping target and applies the configured recovery interval', () => {
  const state = createEffectState()
  const sleepingCombatants = state.combatants.map((combatant) => {
    if (combatant.instanceId !== 'target') {
      return combatant
    }

    return applyStatus({
      definition: {
        statusId: 'sleep',
        tags: ['control', 'debuff'],
        durationSeconds: 5,
        maximumStacks: 1,
        stackingGroup: 'sleep',
        stackingScope: 'per_source_target',
        stackingPolicy: 'independent',
        sourceDeathPolicy: 'persist',
        payload: {
          type: 'control',
          controlType: 'sleep',
        },
      },
      instanceId: 'status:sleep',
      sourceAttackPower: 100,
      sourceId: 'caster',
      target: combatant,
    }).combatant
  })
  const resolution = executeConfiguredSkill(
    sleepingCombatants,
    'gale_arrow',
    'target',
    'projectile_hit',
  )
  const target = resolution.combatants.find(
    ({ instanceId }) => instanceId === 'target',
  )

  assert.ok(target)
  assert.equal(target.statuses.length, 0)
  assert.equal(
    target.actionLockRemainingSeconds,
    BATTLE_CONFIG.controlRecoveryActionIntervalSeconds,
  )
})

test('rally creates one independently timed attack status per living ally', () => {
  const state = createEffectState()
  const resolution = executeConfiguredSkill(
    state.combatants,
    'rallying_call',
    'caster',
    'cast_complete',
  )
  const skill = getSkill('rallying_call')
  const statusEffect = skill.effects.find(
    ({ type }) => type === 'apply_status',
  )
  const playerCount = state.combatants.filter(
    ({ teamId, isAlive }) => teamId === 'player' && isAlive,
  ).length
  const advanced = advanceBattleStatuses({
    battleConfig: BATTLE_CONFIG,
    combatants: resolution.combatants,
    elapsedSeconds: BATTLE_CONFIG.fixedStepSeconds,
  })
  const statuses = resolution.combatants.flatMap(
    ({ statuses: combatantStatuses }) => combatantStatuses,
  )
  const advancedStatuses = advanced.combatants.flatMap(
    ({ statuses: combatantStatuses }) => combatantStatuses,
  )

  assert.ok(statusEffect?.type === 'apply_status')
  assert.equal(statuses.length, playerCount)
  assert.equal(advancedStatuses.length, playerCount)
  assert.ok(
    advancedStatuses.every(
      ({ remainingSeconds }) =>
        remainingSeconds
          < statusEffect.status.durationSeconds,
    ),
  )
})

test('active skill projectiles resolve saved knockback and area effects through the shared executor', () => {
  const state = createEffectState()
  const targetBefore = state.combatants.find(
    ({ instanceId }) => instanceId === 'target',
  )

  assert.ok(targetBefore)

  const createProjectile = (
    skillId: 'gale_arrow' | 'explosive_fireball',
  ) => ({
    id: `projectile:${skillId}`,
    sourceId: 'caster',
    sourceTeamId: 'player' as const,
    targetId: targetBefore.instanceId,
    positionX: 40,
    direction: 1 as const,
    speed: 100,
    collisionWidth: 1,
    maximumDistance: 100,
    maximumLifetimeSeconds: 2,
    travelledDistance: 0,
    elapsedSeconds: 0,
    interception: 'first_valid_unit' as const,
    payload: {
      type: 'active_skill' as const,
      actionId: 'action:1',
      castId: 'cast:1',
      resolvedSkill: skillId === 'gale_arrow'
        ? resolveActiveSkillConfig({
            branch: 'C',
            level: 8,
            skillId,
          })
        : getSkill(skillId),
      selectedTargetId: targetBefore.instanceId,
      simulationTimeSeconds: 1,
      sourceAttackAttribute: 100,
      sourceAttackPower: 100,
      sourceDefensePower: 100,
      sourceHealingPower: 100,
      sourceStatusStacks: skillId === 'gale_arrow'
        ? { tailwind: 3 }
        : {} as Readonly<Record<string, number>>,
    },
  })
  const knockback = resolveProjectileImpact({
    battleConfig: BATTLE_CONFIG,
    battleId: 'test-battle',
    combatants: state.combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    impactTargetId: targetBefore.instanceId,
    nextEffectSequence: 1,
    projectile: createProjectile('gale_arrow'),
    simulationTimeSeconds: 1,
  })
  const displacedTarget = knockback.combatants.find(
    ({ instanceId }) => instanceId === targetBefore.instanceId,
  )

  assert.ok(displacedTarget)
  assert.ok(displacedTarget.positionX > targetBefore.positionX)

  const areaDamage = resolveProjectileImpact({
    battleConfig: BATTLE_CONFIG,
    battleId: 'test-battle',
    combatants: state.combatants.map((combatant) =>
      combatant.instanceId === 'caster'
        ? {
            ...combatant,
            currentHealth: 0,
            isAlive: false,
            stats: {
              ...combatant.stats,
              attack: 0,
            },
          }
        : combatant
    ),
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    impactTargetId: targetBefore.instanceId,
    nextEffectSequence: 1,
    projectile: createProjectile('explosive_fireball'),
    simulationTimeSeconds: 1,
  })

  assert.ok(
    areaDamage.combatants
      .filter(({ teamId }) => teamId === 'enemy')
      .every(
        (combatant) =>
          combatant.currentHealth < combatant.stats.health,
      ),
  )
})
