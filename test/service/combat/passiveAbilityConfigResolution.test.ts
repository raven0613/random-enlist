import assert from 'node:assert/strict'
import test from 'node:test'
import {
  PASSIVE_ABILITIES,
  PASSIVE_ABILITY_DEFINITIONS,
} from '../../../src/configs/combat/passiveAbilities.ts'
import type {
  PassiveAbilityDefinition,
  PassiveAbilityEffectDefinition,
} from '../../../src/configs/combat/passiveAbilities.ts'
import {
  FUSION_CONFIG,
} from '../../../src/configs/fusion/fusionConfig.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  formatPassiveAbility,
} from '../../../src/components/character/characterDisplayText.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'
import {
  resolvePassiveAbilityConfig,
} from '../../../src/service/combat/passives/resolvePassiveAbilityConfig.ts'
import {
  validatePassiveAbilityDefinitions,
} from '../../../src/service/combat/passives/validatePassiveAbilityDefinitions.ts'

test('resolves every configured passive ability from level one through the configured cap', () => {
  for (const definition of PASSIVE_ABILITY_DEFINITIONS) {
    let previousEffects:
      readonly PassiveAbilityEffectDefinition[] =
        definition.baseEffects

    for (
      let level = 1;
      level <= FUSION_CONFIG.passiveAbilityProgression.maximumLevel;
      level += 1
    ) {
      const resolved = resolvePassiveAbilityConfig({
        level,
        passiveAbilityId: definition.id,
      })
      const effectIds = resolved.effects.map(
        ({ effectId }) => effectId,
      )

      assert.equal(resolved.id, definition.id)
      assert.equal(resolved.displayName, definition.displayName)
      assert.equal(resolved.iconId, definition.iconId)
      assert.equal(resolved.level, level)
      assert.equal(new Set(effectIds).size, effectIds.length)
      assert.ok(resolved.effects.length >= 1)
      assert.ok(resolved.effects.length <= 2)
      assert.deepEqual(
        new Set(resolved.effects.map(({ role }) => role)),
        level < 3
          ? new Set(['core'])
          : new Set(['core', 'feature']),
      )
      assert.ok(formatPassiveAbility(resolved).length > 0)
      assert.ok(
        (formatPassiveAbility(resolved).match(/。/g) ?? [])
          .length <= 2,
      )

      if (level === 1) {
        assert.deepEqual(resolved.effects, definition.baseEffects)
      } else {
        assert.notDeepEqual(
          resolved.effects,
          previousEffects,
          `${definition.id} level ${level} must change its resolved effects`,
        )
      }

      previousEffects = resolved.effects
    }
  }
})

test('resolves passive loadout levels once when creating battle state', () => {
  const definition = PASSIVE_ABILITY_DEFINITIONS[0]
  assert.ok(definition)
  const level =
    FUSION_CONFIG.passiveAbilityProgression.maximumLevel
  const setup = createBattleSetup(
    [createCombatantSetup({
      passiveAbilities: [{
        id: definition.id,
        level,
      }],
    })],
    [createCombatantSetup({
      instanceId: 'enemy',
      teamId: 'enemy',
    })],
  )

  const state = createBattleState(setup, BATTLE_CONFIG)
  const player = state.combatants.find(
    ({ teamId }) => teamId === 'player',
  )

  assert.deepEqual(player?.passiveAbilities, [{
    id: definition.id,
    level,
  }])
  assert.deepEqual(
    player?.resolvedPassiveAbilities,
    [resolvePassiveAbilityConfig({
      level,
      passiveAbilityId: definition.id,
    })],
  )
})

test('publishes every passive definition to recruitment and discovery', () => {
  const definitionIds = new Set(
    PASSIVE_ABILITY_DEFINITIONS.map(({ id }) => id),
  )
  const publicIds = new Set(
    PASSIVE_ABILITIES.map(({ id }) => id),
  )

  assert.deepEqual(publicIds, definitionIds)
})

test('keeps rescue shield and skill progress on their distinct targets', () => {
  const resolved = resolvePassiveAbilityConfig({
    level: 3,
    passiveAbilityId: 'rescue_instinct',
  })
  const shieldReaction = resolved.effects.find(
    ({ effectId }) => effectId === 'first_ally_rescue',
  )
  const progressReaction = resolved.effects.find(
    ({ effectId }) => effectId === 'rescue_skill_progress',
  )

  assert.equal(shieldReaction?.type, 'reaction')
  assert.equal(progressReaction?.type, 'reaction')

  if (
    shieldReaction?.type !== 'reaction'
    || progressReaction?.type !== 'reaction'
  ) {
    return
  }

  assert.equal(shieldReaction.target, 'event_target')
  assert.deepEqual(
    shieldReaction.actions.map(({ type }) => type),
    ['apply_status'],
  )
  assert.equal(progressReaction.target, 'source')
  assert.deepEqual(
    progressReaction.actions.map(({ type }) => type),
    ['grant_active_skill_progress'],
  )
})

test('rejects unknown passive ids and levels outside the configured range', () => {
  assert.throws(
    () => resolvePassiveAbilityConfig({
      level: 1,
      passiveAbilityId: 'missing-passive',
    }),
    /missing-passive.*definition was not found/i,
  )
  assert.throws(
    () => resolvePassiveAbilityConfig({
      level: 0,
      passiveAbilityId: PASSIVE_ABILITY_DEFINITIONS[0]?.id ?? '',
    }),
    /level 0.*outside 1 through 5/i,
  )
  assert.throws(
    () => resolvePassiveAbilityConfig({
      level:
        FUSION_CONFIG.passiveAbilityProgression.maximumLevel + 1,
      passiveAbilityId: PASSIVE_ABILITY_DEFINITIONS[0]?.id ?? '',
    }),
    /outside 1 through 5/i,
  )
})

test('validates duplicate ids, invalid values, and unknown replacement effects', () => {
  const definition = PASSIVE_ABILITY_DEFINITIONS[0]
  assert.ok(definition)

  assert.throws(
    () => validatePassiveAbilityDefinitions([
      definition,
      definition,
    ]),
    new RegExp(`duplicate passive ability id ${definition.id}`, 'i'),
  )

  const baseEffect = definition.baseEffects[0]
  assert.ok(baseEffect)
  assert.equal(
    baseEffect.type,
    'active_skill_damage_multiplier',
  )

  if (baseEffect.type !== 'active_skill_damage_multiplier') {
    return
  }

  const invalidValueDefinition = {
    ...definition,
    id: 'invalid-passive-value',
    baseEffects: [{
      ...baseEffect,
      multiplier: Number.NaN,
    }],
  } satisfies PassiveAbilityDefinition

  assert.throws(
    () => validatePassiveAbilityDefinitions([
      invalidValueDefinition,
    ]),
    /invalid-passive-value.*multiplier/i,
  )

  const invalidReplacementDefinition = {
    ...definition,
    id: 'invalid-passive-replacement',
    upgrades: {
      ...definition.upgrades,
      level2: {
        replaceEffects: [{
          ...baseEffect,
          effectId: 'missing-effect',
        }],
      },
    },
  } satisfies PassiveAbilityDefinition

  assert.throws(
    () => validatePassiveAbilityDefinitions([
      invalidReplacementDefinition,
    ]),
    /invalid-passive-replacement.*level2.*missing-effect/i,
  )
})
