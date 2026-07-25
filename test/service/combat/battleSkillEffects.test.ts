import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ACTIVE_SKILLS,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  advanceCombatModifiers,
} from '../../../src/service/combat/battle/combatModifiers.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import {
  resolveInstantSkillEffect,
  resolveProjectilePayload,
} from '../../../src/service/combat/battle/resolveCombatEffects.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

function getSkill(
  skillId:
    | 'arc_cannon'
    | 'emergency_heal'
    | 'shield_bash'
    | 'rallying_call',
) {
  const skill = ACTIVE_SKILLS.find(({ id }) => id === skillId)

  assert.ok(skill)

  return skill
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

test('emergency heal restores the selected injured ally without exceeding maximum health', () => {
  const state = createEffectState()
  const caster = state.combatants.find(
    ({ instanceId }) => instanceId === 'caster',
  )
  const woundedCombatants = state.combatants.map((combatant) =>
    combatant.instanceId === 'ally'
      ? {
          ...combatant,
          currentHealth: 1,
        }
      : combatant
  )

  assert.ok(caster)

  const resolution = resolveInstantSkillEffect(
    woundedCombatants,
    [],
    caster,
    'ally',
    getSkill('emergency_heal'),
    1,
    1,
    BATTLE_CONFIG,
  )
  const healedAlly = resolution.combatants.find(
    ({ instanceId }) => instanceId === 'ally',
  )

  assert.ok(healedAlly)
  assert.ok(healedAlly.currentHealth > 1)
  assert.ok(healedAlly.currentHealth <= healedAlly.stats.health)
  assert.ok(
    resolution.events.some(({ type }) => type === 'healing'),
  )
})

test('shield bash deals damage and adds an independent stun instance', () => {
  const state = createEffectState()
  const caster = state.combatants.find(
    ({ instanceId }) => instanceId === 'caster',
  )

  assert.ok(caster)

  const resolution = resolveInstantSkillEffect(
    state.combatants,
    [],
    caster,
    'target',
    getSkill('shield_bash'),
    1,
    1,
    BATTLE_CONFIG,
  )
  const target = resolution.combatants.find(
    ({ instanceId }) => instanceId === 'target',
  )

  assert.ok(target)
  assert.ok(target.currentHealth < target.stats.health)
  assert.equal(target.controls.length, 1)
  assert.equal(target.controls[0]?.type, 'stun')
})

test('damage wakes a sleeping target and applies the configured recovery interval', () => {
  const state = createEffectState()
  const caster = state.combatants.find(
    ({ instanceId }) => instanceId === 'caster',
  )
  const sleepingCombatants = state.combatants.map((combatant) =>
    combatant.instanceId === 'target'
      ? {
          ...combatant,
          controls: [{
            id: 'sleep',
            type: 'sleep' as const,
            sourceId: 'caster',
            remainingSeconds: 5,
          }],
        }
      : combatant
  )

  assert.ok(caster)

  const resolution = resolveInstantSkillEffect(
    sleepingCombatants,
    [],
    caster,
    'target',
    getSkill('arc_cannon'),
    1,
    1,
    BATTLE_CONFIG,
  )
  const target = resolution.combatants.find(
    ({ instanceId }) => instanceId === 'target',
  )

  assert.ok(target)
  assert.equal(target.controls.length, 0)
  assert.equal(
    target.actionLockRemainingSeconds,
    BATTLE_CONFIG.controlRecoveryActionIntervalSeconds,
  )
})

test('rally creates one independently timed attack modifier per living ally', () => {
  const state = createEffectState()
  const caster = state.combatants.find(
    ({ instanceId }) => instanceId === 'caster',
  )

  assert.ok(caster)

  const skill = getSkill('rallying_call')
  const resolution = resolveInstantSkillEffect(
    state.combatants,
    [],
    caster,
    caster.instanceId,
    skill,
    1,
    1,
    BATTLE_CONFIG,
  )
  const playerCount = state.combatants.filter(
    ({ teamId, isAlive }) => teamId === 'player' && isAlive,
  ).length
  const afterCasterDeath = resolution.combatants.map((combatant) =>
    combatant.instanceId === caster.instanceId
      ? {
          ...combatant,
          currentHealth: 0,
          isAlive: false,
        }
      : combatant
  )
  const advancedModifiers = advanceCombatModifiers(
    resolution.modifiers,
    BATTLE_CONFIG.fixedStepSeconds,
  )

  assert.equal(resolution.modifiers.length, playerCount)
  assert.ok(afterCasterDeath.some(({ isAlive }) => !isAlive))
  assert.equal(advancedModifiers.length, playerCount)
  assert.ok(
    advancedModifiers.every(
      ({ remainingSeconds }) =>
        remainingSeconds < skill.effect.durationSeconds,
    ),
  )
})

test('projectile payload resolves knockback and area damage from its saved data', () => {
  const state = createEffectState()
  const targetBefore = state.combatants.find(
    ({ instanceId }) => instanceId === 'target',
  )

  assert.ok(targetBefore)

  const knockback = resolveProjectilePayload(
    state.combatants,
    [],
    {
      id: 'knockback',
      sourceId: 'caster',
      sourceTeamId: 'player',
      direction: 1,
      payload: {
        type: 'damage_and_knockback',
        rawDamage: 100,
        knockbackDistance: 2,
      },
    },
    targetBefore.instanceId,
    1,
    BATTLE_CONFIG,
  )
  const displacedTarget = knockback.combatants.find(
    ({ instanceId }) => instanceId === targetBefore.instanceId,
  )

  assert.ok(displacedTarget)
  assert.ok(displacedTarget.positionX > targetBefore.positionX)

  const areaDamage = resolveProjectilePayload(
    state.combatants,
    [],
    {
      id: 'area',
      sourceId: 'caster',
      sourceTeamId: 'player',
      direction: 1,
      payload: {
        type: 'area_damage',
        rawDamage: 100,
        areaRadius: 2,
      },
    },
    targetBefore.instanceId,
    1,
    BATTLE_CONFIG,
  )

  assert.ok(
    areaDamage.combatants
      .filter(({ teamId }) => teamId === 'enemy')
      .every(
        (combatant) =>
          combatant.currentHealth < combatant.stats.health,
      ),
  )
})
