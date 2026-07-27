import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  PassiveDamageKind,
  ResolvedPassiveAbilityConfig,
} from '../../../src/configs/combat/passiveAbilities.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  advanceAreaEffects,
} from '../../../src/service/combat/battle/advanceAreaEffects.ts'
import {
  resolveBasicAttacks,
} from '../../../src/service/combat/battle/resolveBasicAttacks.ts'
import {
  resolveProjectileImpact,
} from '../../../src/service/combat/battle/resolveProjectileImpact.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import type {
  BattleEvent,
  BattleProjectile,
  CombatantState,
} from '../../../src/service/combat/battle/combatTypes.ts'
import {
  executeSkillEffects,
} from '../../../src/service/combat/skills/executeSkillEffects.ts'
import {
  advanceBattleStatuses,
} from '../../../src/service/combat/statuses/advanceBattleStatuses.ts'
import {
  applyStatus,
} from '../../../src/service/combat/statuses/applyStatus.ts'
import {
  createPassiveCombatProfile,
} from '../../../src/service/combat/passives/passiveModifiers.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

const TEST_DAMAGE_MULTIPLIER = 2
const TEST_RAW_DAMAGE = 10

function createDamagePathState(
  kind: PassiveDamageKind,
): readonly CombatantState[] {
  const state = createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'source',
        positionX: 40,
        stats: {
          attack: TEST_RAW_DAMAGE,
        },
      })],
      [createCombatantSetup({
        instanceId: 'target',
        teamId: 'enemy',
        positionX: 42,
        stats: {
          defense: 0,
        },
      })],
    ),
    BATTLE_CONFIG,
  )
  const testPassive = {
    id: 'test-damage-context',
    displayName: '測試傷害上下文',
    iconId: 'test-damage-context',
    level: 1,
    effects: [{
      effectId: `only-${kind}`,
      role: 'core',
      type: 'damage_multiplier',
      damageKinds: [kind],
      multiplier: TEST_DAMAGE_MULTIPLIER,
      condition: {
        type: 'target_health_ratio_below',
        ratio: 1,
      },
    }],
  } as const satisfies ResolvedPassiveAbilityConfig

  return state.combatants.map((combatant) => {
    if (combatant.instanceId === 'source') {
      return {
        ...combatant,
        passiveCombatProfile:
          createPassiveCombatProfile([testPassive]),
      }
    }

    return combatant.instanceId === 'target'
      ? {
          ...combatant,
          currentHealth: combatant.stats.health * 0.9,
        }
      : combatant
  })
}

function getDamage(
  events: readonly BattleEvent[],
): number {
  const event = events.find(
    (candidate) =>
      candidate.type === 'damage'
      && candidate.targetId === 'target',
  )

  assert.equal(event?.type, 'damage')
  return event?.type === 'damage' ? event.damage : 0
}

test('routes melee and ranged basic attacks through basic-attack damage context', () => {
  const meleeCombatants = createDamagePathState(
    'basic_attack',
  ).map((combatant) =>
    combatant.instanceId === 'source'
      ? {
          ...combatant,
          basicAttackProgress: 1,
          targetId: 'target',
        }
      : combatant
  )
  const melee = resolveBasicAttacks(
    meleeCombatants,
    [],
    1,
    BATTLE_CONFIG,
    'context-test',
    1,
  )
  const source = meleeCombatants.find(
    ({ instanceId }) => instanceId === 'source',
  )
  assert.ok(source)
  assert.equal(
    getDamage(melee.events),
    source.stats.attack * TEST_DAMAGE_MULTIPLIER,
  )

  const rangedCombatants = createDamagePathState(
    'basic_attack',
  )
  const projectile = {
    id: 'basic-projectile',
    sourceId: 'source',
    sourceTeamId: 'player',
    targetId: 'target',
    positionX: 40,
    direction: 1,
    speed: 100,
    collisionWidth: 1,
    maximumDistance: 100,
    maximumLifetimeSeconds: 2,
    travelledDistance: 0,
    elapsedSeconds: 0,
    interception: 'first_valid_unit',
    payload: {
      type: 'basic_attack_damage',
      actionId: 'ranged-basic-action',
      rawDamage: TEST_RAW_DAMAGE,
    },
  } as const satisfies BattleProjectile
  const ranged = resolveProjectileImpact({
    battleConfig: BATTLE_CONFIG,
    battleId: 'context-test',
    combatants: rangedCombatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    impactTargetId: 'target',
    nextEffectSequence: 1,
    projectile,
    simulationTimeSeconds: 1,
  })

  assert.equal(
    getDamage(ranged.events),
    TEST_RAW_DAMAGE * TEST_DAMAGE_MULTIPLIER,
  )
})

test('routes direct, area, and periodic damage through their distinct contexts', () => {
  const directCombatants = createDamagePathState(
    'active_skill',
  )
  const source = directCombatants.find(
    ({ instanceId }) => instanceId === 'source',
  )
  assert.ok(source)
  const direct = executeSkillEffects({
    actionId: 'direct-action',
    battleConfig: BATTLE_CONFIG,
    battleId: 'context-test',
    castId: 'direct-cast',
    combatants: directCombatants,
    deliveryDirection: null,
    hitTargetIds: [],
    nextEffectSequence: 1,
    resolvedSkill: {
      ...source.resolvedActiveSkill,
      effects: [{
        effectId: 'direct-damage',
        trigger: 'cast_complete',
        target: {
          type: 'selected_target',
        },
        type: 'damage',
        damageMultiplier: 1,
      }],
    },
    selectedTargetId: 'target',
    simulationTimeSeconds: 1,
    sourceAttackPower: TEST_RAW_DAMAGE,
    sourceId: 'source',
    trigger: 'cast_complete',
  })
  assert.equal(
    getDamage(direct.events),
    TEST_RAW_DAMAGE * TEST_DAMAGE_MULTIPLIER,
  )

  const area = advanceAreaEffects({
    areas: [{
      id: 'test-area',
      actionId: 'area-action',
      sourceId: 'source',
      sourceTeamId: 'player',
      positionX: 42,
      radius: 1,
      remainingSeconds: 1,
      intervalSeconds: 1,
      nextTickSeconds: 1,
      rawDamagePerTick: TEST_RAW_DAMAGE,
    }],
    battleConfig: BATTLE_CONFIG,
    combatants: createDamagePathState('area'),
    elapsedSeconds: 1,
  })
  assert.equal(
    getDamage(area.events),
    TEST_RAW_DAMAGE * TEST_DAMAGE_MULTIPLIER,
  )

  const periodicCombatants =
    createDamagePathState('periodic')
  const periodicTarget = periodicCombatants.find(
    ({ instanceId }) => instanceId === 'target',
  )
  assert.ok(periodicTarget)
  const poisoned = applyStatus({
    definition: {
      statusId: 'test-periodic',
      tags: ['damage_over_time'],
      durationSeconds: 2,
      maximumStacks: 1,
      stackingGroup: 'test-periodic',
      stackingScope: 'per_source_target',
      stackingPolicy: 'refresh_by_source',
      sourceDeathPolicy: 'persist',
      payload: {
        type: 'periodic_damage',
        intervalSeconds: 1,
        damageMultiplierPerTick: 1,
      },
    },
    instanceId: 'test-periodic-status',
    sourceAttackPower: TEST_RAW_DAMAGE,
    sourceId: 'source',
    target: periodicTarget,
  })
  const periodic = advanceBattleStatuses({
    battleConfig: BATTLE_CONFIG,
    combatants: periodicCombatants.map((combatant) =>
      combatant.instanceId === 'target'
        ? poisoned.combatant
        : combatant
    ),
    elapsedSeconds: 1,
  })

  assert.equal(
    getDamage(periodic.events),
    TEST_RAW_DAMAGE * TEST_DAMAGE_MULTIPLIER,
  )
})
