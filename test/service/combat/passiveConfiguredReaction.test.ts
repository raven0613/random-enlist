import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  PassiveAbilityReactionDefinition,
} from '../../../src/configs/combat/passiveAbilities.ts'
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
  executePassiveEffects,
} from '../../../src/service/combat/passives/executePassiveEffects.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

test('a configured basic-hit debuff and skill-progress reaction needs no passive id branch', () => {
  const state = createBattleState(
    createBattleSetup(
      [createCombatantSetup()],
      [createCombatantSetup({
        instanceId: 'enemy',
        teamId: 'enemy',
      })],
    ),
    BATTLE_CONFIG,
  )
  const target = state.combatants[0]
  const source = state.combatants[1]
  assert.ok(target)
  assert.ok(source)
  const configuredReaction = {
    effectId: 'configured_hit_response',
    role: 'feature',
    type: 'reaction',
    trigger: {
      type: 'basic_attack_damage_received',
    },
    target: 'source',
    actions: [
      {
        type: 'apply_status',
        status: {
          statusId: 'configured_test_debuff',
          tags: ['debuff'],
          durationSeconds: 2,
          maximumStacks: 1,
          stackingGroup: 'configured_test_debuff',
          stackingScope: 'per_source_target',
          stackingPolicy: 'refresh_by_source',
          sourceDeathPolicy: 'persist',
          payload: {
            type: 'attribute_modifier',
            attribute: 'movement_speed',
            layer: 'configured_test_debuff',
            operation: 'multiplicative',
            ratio: -0.1,
          },
        },
      },
      {
        type: 'grant_active_skill_progress',
        ratio: 0.1,
      },
    ],
  } as const satisfies PassiveAbilityReactionDefinition
  const configured = state.combatants.map((combatant) =>
    combatant.instanceId === target.instanceId
      ? {
          ...combatant,
          passiveCombatProfile: {
            ...combatant.passiveCombatProfile,
            reactions: [{
              passiveAbilityId: 'configured_test_passive',
              effect: configuredReaction,
            }],
          },
        }
      : combatant
  )
  const request = {
    actionId: 'configured:basic',
    sourceId: source.instanceId,
    targetId: target.instanceId,
    kind: 'basic_attack',
    rawDamage: source.stats.attack,
  } as const
  const targetHealthBeforeDamage = target.currentHealth
  const damage = applyDamage(
    configured,
    request,
    BATTLE_CONFIG,
  )
  assert.ok(damage.damageResult)
  const result = executePassiveEffects({
    battleConfig: BATTLE_CONFIG,
    battleId: state.encounterId,
    combatants: damage.combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    event: {
      type: 'damage_completed',
      damageResult: damage.damageResult,
      targetHealthBeforeDamage,
    },
    nextEffectSequence: state.nextEffectSequence,
  })
  const targetAfter = result.combatants.find(
    ({ instanceId }) => instanceId === target.instanceId,
  )
  assert.ok(targetAfter)
  assert.ok(
    targetAfter.statuses.some(
      ({ statusId }) => statusId === 'configured_test_debuff',
    ),
  )
  assert.equal(targetAfter.activeSkillProgress, 0.1)
})
