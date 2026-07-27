import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  PassiveAbilityEffectDefinition,
  PassiveAbilityId,
  PassiveDamageKind,
} from '../../../src/configs/combat/passiveAbilities.ts'
import type {
  StatusDefinition,
} from '../../../src/configs/combat/statuses.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import type {
  CombatDamageRequest,
} from '../../../src/service/combat/battle/combatTypes.ts'
import {
  applyDamage,
} from '../../../src/service/combat/battle/applyCombatDamage.ts'
import {
  calculateFinalDamage,
} from '../../../src/service/combat/battle/combatMath.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import {
  advanceCombatantTimers,
} from '../../../src/service/combat/battle/advanceCombatantTimers.ts'
import {
  resolveCompletedActiveSkills,
} from '../../../src/service/combat/battle/advanceActiveSkills.ts'
import {
  applyStatus,
} from '../../../src/service/combat/statuses/applyStatus.ts'
import {
  createPassiveCombatProfile,
  getActiveSkillDamageSnapshotMultiplier,
} from '../../../src/service/combat/passives/passiveModifiers.ts'
import {
  resolvePassiveAbilityConfig,
} from '../../../src/service/combat/passives/resolvePassiveAbilityConfig.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

function getResolvedEffect(
  passiveAbilityId: PassiveAbilityId,
  level: number,
  effectType: PassiveAbilityEffectDefinition['type'],
): PassiveAbilityEffectDefinition {
  const effect = resolvePassiveAbilityConfig({
    level,
    passiveAbilityId,
  }).effects.find(({ type }) => type === effectType)

  assert.ok(effect)
  return effect
}

function createStateWithPassive(
  passiveAbilityId: PassiveAbilityId,
  level = 1,
) {
  return createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        passiveAbilities: [{
          id: passiveAbilityId,
          level,
        }],
      })],
      [createCombatantSetup({
        instanceId: 'enemy',
        teamId: 'enemy',
      })],
    ),
    BATTLE_CONFIG,
  )
}

test('applies configured health, defense, attack speed, and movement modifiers once when battle state is created', () => {
  const baseStats = createCombatantSetup().stats
  const cases = [
    {
      passiveAbilityId: 'robust_physique',
      attribute: 'max_health',
      stat: 'health',
    },
    {
      passiveAbilityId: 'iron_stance',
      attribute: 'defense',
      stat: 'defense',
    },
    {
      passiveAbilityId: 'skilled_hands',
      attribute: 'attacks_per_second',
      stat: 'attacksPerSecond',
    },
    {
      passiveAbilityId: 'light_step',
      attribute: 'movement_speed',
      stat: 'movementSpeed',
    },
  ] as const

  for (const currentCase of cases) {
    const effect = getResolvedEffect(
      currentCase.passiveAbilityId,
      1,
      'stat_multiplier',
    )
    assert.equal(effect.type, 'stat_multiplier')

    if (effect.type !== 'stat_multiplier') {
      continue
    }

    assert.equal(effect.attribute, currentCase.attribute)

    const combatant = createStateWithPassive(
      currentCase.passiveAbilityId,
    ).combatants.find(({ teamId }) => teamId === 'player')
    assert.ok(combatant)
    assert.equal(
      combatant.stats[currentCase.stat],
      baseStats[currentCase.stat] * effect.multiplier,
    )

    if (currentCase.stat === 'health') {
      assert.equal(combatant.currentHealth, combatant.stats.health)
    }
  }
})

test('uses the configured passive cooldown multiplier from the prebuilt profile', () => {
  const combatant = createStateWithPassive(
    'calm_focus',
  ).combatants.find(({ teamId }) => teamId === 'player')
  const effect = getResolvedEffect(
    'calm_focus',
    1,
    'active_skill_cooldown_multiplier',
  )
  assert.ok(combatant)
  assert.equal(
    effect.type,
    'active_skill_cooldown_multiplier',
  )

  if (
    effect.type !== 'active_skill_cooldown_multiplier'
  ) {
    return
  }

  const advanced = advanceCombatantTimers(
    combatant,
    BATTLE_CONFIG,
  )
  const expectedProgress =
    BATTLE_CONFIG.fixedStepSeconds
    / (
      combatant.resolvedActiveSkill.cooldownSeconds
      * effect.multiplier
    )

  assert.ok(
    Math.abs(
      advanced.activeSkillProgress - expectedProgress,
    ) <= Number.EPSILON,
  )
})

test('keeps active-skill damage amplification out of attack-scaled shields', () => {
  const state = createStateWithPassive(
    'precision_calibration',
    5,
  )
  const source = state.combatants.find(
    ({ teamId }) => teamId === 'player',
  )
  const target = state.combatants.find(
    ({ teamId }) => teamId === 'enemy',
  )
  assert.ok(source)
  assert.ok(target)

  const profile = createPassiveCombatProfile(
    source.resolvedPassiveAbilities,
  )
  const damageMultiplier =
    getActiveSkillDamageSnapshotMultiplier(profile)
  const shieldDefinition = {
    statusId: 'attack-scaled-test-shield',
    tags: ['buff'],
    durationSeconds: 5,
    maximumStacks: 1,
    stackingGroup: 'attack-scaled-test-shield',
    stackingScope: 'per_source_target',
    stackingPolicy: 'refresh_by_source',
    sourceDeathPolicy: 'persist',
    payload: {
      type: 'shield',
      amountMultiplier: 2,
      scalingAttribute: 'attack',
    },
  } as const satisfies StatusDefinition
  const result = applyStatus({
    definition: shieldDefinition,
    instanceId: 'status:test-shield',
    sourceAttackAttribute: source.stats.attack,
    sourceAttackPower:
      source.stats.attack * damageMultiplier,
    sourceId: source.instanceId,
    target,
  })

  assert.equal(
    result.status.remainingShield,
    source.stats.attack
      * shieldDefinition.payload.amountMultiplier,
  )
})

test('snapshots configured precision damage separately from the source attack attribute', () => {
  const state = createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        activeSkillId: 'gale_arrow',
        passiveAbilities: [{
          id: 'precision_calibration',
          level: 1,
        }],
      })],
      [createCombatantSetup({
        instanceId: 'enemy',
        teamId: 'enemy',
      })],
    ),
    BATTLE_CONFIG,
  )
  const source = state.combatants.find(
    ({ teamId }) => teamId === 'player',
  )
  const target = state.combatants.find(
    ({ teamId }) => teamId === 'enemy',
  )
  const effect = getResolvedEffect(
    'precision_calibration',
    1,
    'active_skill_damage_multiplier',
  )
  assert.ok(source)
  assert.ok(target)
  assert.equal(
    effect.type,
    'active_skill_damage_multiplier',
  )

  if (effect.type !== 'active_skill_damage_multiplier') {
    return
  }

  const completed = resolveCompletedActiveSkills(
    state.combatants.map((combatant) =>
      combatant.instanceId === source.instanceId
        ? {
            ...combatant,
            currentAction: {
              type: 'active_skill',
              skillId: combatant.activeSkillId,
              targetId: target.instanceId,
              remainingSeconds: 0,
            },
          }
        : combatant
    ),
    [],
    1,
    BATTLE_CONFIG,
    'precision-snapshot-test',
    1,
  )
  const projectile = completed.projectiles[0]

  assert.equal(projectile?.payload.type, 'active_skill')

  if (projectile?.payload.type !== 'active_skill') {
    return
  }

  assert.equal(
    projectile.payload.sourceAttackAttribute,
    source.stats.attack,
  )
  assert.equal(
    projectile.payload.sourceAttackPower,
    source.stats.attack * effect.multiplier,
  )
  assert.equal(
    projectile.payload.sourceHealingPower,
    source.stats.attack,
  )
})

test('applies the same pre-hit conditional passive modifier to every damage kind', () => {
  const state = createStateWithPassive(
    'victory_pursuit',
    5,
  )
  const source = state.combatants.find(
    ({ teamId }) => teamId === 'player',
  )
  const originalTarget = state.combatants.find(
    ({ teamId }) => teamId === 'enemy',
  )
  const effect = getResolvedEffect(
    'victory_pursuit',
    5,
    'damage_multiplier',
  )
  assert.ok(source)
  assert.ok(originalTarget)
  assert.equal(effect.type, 'damage_multiplier')

  if (effect.type !== 'damage_multiplier') {
    return
  }

  const target = {
    ...originalTarget,
    currentHealth:
      originalTarget.stats.health
      * effect.condition.ratio
      * 0.99,
  }
  const combatants = state.combatants.map((combatant) =>
    combatant.instanceId === target.instanceId
      ? target
      : combatant
  )
  const rawDamage = source.stats.attack

  for (const kind of effect.damageKinds) {
    const request: CombatDamageRequest = {
      actionId: `test-action:${kind}`,
      sourceId: source.instanceId,
      targetId: target.instanceId,
      kind,
      rawDamage,
    }
    const result = applyDamage(
      combatants,
      request,
      BATTLE_CONFIG,
    )

    assert.equal(result.damageResult?.actionId, request.actionId)
    assert.equal(result.damageResult?.kind, kind)
    assert.equal(result.damageResult?.rawDamage, rawDamage)
    assert.equal(
      result.damageResult?.finalDamage,
      calculateFinalDamage(
        rawDamage * effect.multiplier,
        target,
        BATTLE_CONFIG,
      ),
    )
  }
})

test('does not apply a below-health passive at the exact threshold', () => {
  const state = createStateWithPassive(
    'victory_pursuit',
    5,
  )
  const source = state.combatants.find(
    ({ teamId }) => teamId === 'player',
  )
  const originalTarget = state.combatants.find(
    ({ teamId }) => teamId === 'enemy',
  )
  const effect = getResolvedEffect(
    'victory_pursuit',
    5,
    'damage_multiplier',
  )
  assert.ok(source)
  assert.ok(originalTarget)
  assert.equal(effect.type, 'damage_multiplier')

  if (effect.type !== 'damage_multiplier') {
    return
  }

  const target = {
    ...originalTarget,
    currentHealth:
      originalTarget.stats.health * effect.condition.ratio,
  }
  const rawDamage = source.stats.attack
  const kind: PassiveDamageKind = effect.damageKinds[0]
    ?? 'basic_attack'
  const result = applyDamage(
    state.combatants.map((combatant) =>
      combatant.instanceId === target.instanceId
        ? target
        : combatant
    ),
    {
      actionId: 'threshold-action',
      sourceId: source.instanceId,
      targetId: target.instanceId,
      kind,
      rawDamage,
    },
    BATTLE_CONFIG,
  )

  assert.equal(
    result.damageResult?.finalDamage,
    calculateFinalDamage(
      rawDamage,
      target,
      BATTLE_CONFIG,
    ),
  )
})
