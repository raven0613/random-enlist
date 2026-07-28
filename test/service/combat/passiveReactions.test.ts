import assert from 'node:assert/strict'
import test from 'node:test'
import './passiveAdvancedIntegration.test.ts'
import './passiveAdvancedReactions.test.ts'
import './passiveConfiguredReaction.test.ts'
import './passiveMovementAndProgress.test.ts'
import type {
  PassiveAbilityId,
  PassiveAbilityReactionDefinition,
} from '../../../src/configs/combat/passiveAbilities.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  applyDamage,
} from '../../../src/service/combat/battle/applyCombatDamage.ts'
import type {
  CombatDamageRequest,
  CombatantState,
} from '../../../src/service/combat/battle/combatTypes.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import {
  executePassiveEffects,
} from '../../../src/service/combat/passives/executePassiveEffects.ts'
import {
  resolvePassiveAbilityConfig,
} from '../../../src/service/combat/passives/resolvePassiveAbilityConfig.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

function getReaction(
  passiveAbilityId: PassiveAbilityId,
  level: number,
  triggerType:
    PassiveAbilityReactionDefinition['trigger']['type'],
): PassiveAbilityReactionDefinition {
  const reaction = resolvePassiveAbilityConfig({
    level,
    passiveAbilityId,
  }).effects.find(
    (effect) =>
      effect.type === 'reaction'
      && effect.trigger.type === triggerType,
  )

  assert.ok(reaction)
  assert.equal(reaction.type, 'reaction')
  return reaction
}

function createReactionState(
  passiveAbilityId: PassiveAbilityId,
  level: number,
  targetHealth = 1000,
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
        stats: {
          health: targetHealth,
        },
      })],
    ),
    BATTLE_CONFIG,
  )
}

function executeDamageEvent(
  combatants: readonly CombatantState[],
  request: CombatDamageRequest,
  sequence: number,
) {
  const target = combatants.find(
    ({ instanceId }) => instanceId === request.targetId,
  )
  assert.ok(target)
  const targetHealthBeforeDamage = target.currentHealth
  const damage = applyDamage(
    combatants,
    request,
    BATTLE_CONFIG,
  )
  assert.ok(damage.damageResult)

  return executePassiveEffects({
    battleConfig: BATTLE_CONFIG,
    battleId: 'passive-reaction-test',
    combatants: damage.combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    event: {
      type: 'damage_completed',
      damageResult: damage.damageResult,
      targetHealthBeforeDamage,
    },
    nextEffectSequence: sequence,
  })
}

for (const level of [3, 5]) {
  test(`precision calibration level ${level} refreshes one armed hit and consumes it on the next main basic attack`, () => {
    const reaction = getReaction(
      'precision_calibration',
      level,
      'next_basic_attack_after_active_skill',
    )
    const damageAction = reaction.actions.find(
      ({ type }) => type === 'damage',
    )
    assert.ok(damageAction)
    assert.equal(damageAction.type, 'damage')
    const state = createReactionState(
      'precision_calibration',
      level,
    )
    const source = state.combatants.find(
      ({ teamId }) => teamId === 'player',
    )
    const target = state.combatants.find(
      ({ teamId }) => teamId === 'enemy',
    )
    assert.ok(source)
    assert.ok(target)

    const firstArm = executePassiveEffects({
      battleConfig: BATTLE_CONFIG,
      battleId: state.encounterId,
      combatants: state.combatants,
      effectExecutionBudget:
        BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
      event: {
        type: 'active_skill_completed',
        actionId: 'active:1',
        sourceId: source.instanceId,
        targetId: target.instanceId,
      },
      nextEffectSequence: state.nextEffectSequence,
    })
    const refreshedArm = executePassiveEffects({
      battleConfig: BATTLE_CONFIG,
      battleId: state.encounterId,
      combatants: firstArm.combatants,
      effectExecutionBudget:
        BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
      event: {
        type: 'active_skill_completed',
        actionId: 'active:2',
        sourceId: source.instanceId,
        targetId: target.instanceId,
      },
      nextEffectSequence: firstArm.nextEffectSequence,
    })
    const sourceAfterArm = refreshedArm.combatants.find(
      ({ instanceId }) => instanceId === source.instanceId,
    )
    assert.ok(sourceAfterArm)
    assert.equal(
      sourceAfterArm.passiveRuntimeState.armedEffectIds.length,
      1,
    )

    const hit = executeDamageEvent(
      refreshedArm.combatants,
      {
        actionId: 'basic:1',
        sourceId: source.instanceId,
        targetId: target.instanceId,
        kind: 'basic_attack',
        rawDamage: source.stats.attack,
      },
      refreshedArm.nextEffectSequence,
    )
    const sourceAfterHit = hit.combatants.find(
      ({ instanceId }) => instanceId === source.instanceId,
    )
    assert.ok(sourceAfterHit)
    assert.deepEqual(
      sourceAfterHit.passiveRuntimeState.armedEffectIds,
      [],
    )
    assert.equal(hit.effectExecutions, reaction.actions.length)
    const passiveDamageEvent = hit.events.find(
      (event) =>
        event.type === 'damage'
        && event.damageSource.type === 'passive_ability',
    )
    assert.equal(passiveDamageEvent?.type, 'damage')
    assert.deepEqual(
      passiveDamageEvent?.type === 'damage'
        ? passiveDamageEvent.damageSource
        : null,
      {
        type: 'passive_ability',
        passiveAbilityId: 'precision_calibration',
      },
    )

    const secondHit = executeDamageEvent(
      hit.combatants,
      {
        actionId: 'basic:2',
        sourceId: source.instanceId,
        targetId: target.instanceId,
        kind: 'basic_attack',
        rawDamage: source.stats.attack,
      },
      hit.nextEffectSequence,
    )
    assert.equal(secondHit.effectExecutions, 0)
  })
}

for (const level of [3, 5]) {
  test(`skilled hands level ${level} triggers only on each configured main basic hit count`, () => {
    const reaction = getReaction(
      'skilled_hands',
      level,
      'every_nth_basic_attack',
    )
    assert.equal(
      reaction.trigger.type,
      'every_nth_basic_attack',
    )
    if (reaction.trigger.type !== 'every_nth_basic_attack') {
      return
    }
    const state = createReactionState(
      'skilled_hands',
      level,
    )
    const source = state.combatants[0]
    const target = state.combatants[1]
    assert.ok(source)
    assert.ok(target)
    let combatants = state.combatants
    let sequence = state.nextEffectSequence

    for (
      let hitIndex = 1;
      hitIndex <= reaction.trigger.count;
      hitIndex += 1
    ) {
      const result = executeDamageEvent(
        combatants,
        {
          actionId: `basic:${hitIndex}`,
          sourceId: source.instanceId,
          targetId: target.instanceId,
          kind: 'basic_attack',
          rawDamage: source.stats.attack,
        },
        sequence,
      )

      assert.equal(
        result.effectExecutions,
        hitIndex === reaction.trigger.count
          ? reaction.actions.length
          : 0,
      )
      combatants = result.combatants
      sequence = result.nextEffectSequence
    }

    const sourceAfterTrigger = combatants.find(
      ({ instanceId }) => instanceId === source.instanceId,
    )
    assert.ok(sourceAfterTrigger)
    assert.equal(
      Object.values(
        sourceAfterTrigger.passiveRuntimeState
          .countersByEffectId,
      )[0],
      0,
    )
  })
}

for (const level of [3, 5]) {
  test(`robust physique level ${level} heals once after surviving the configured health crossing`, () => {
    const reaction = getReaction(
      'robust_physique',
      level,
      'self_health_below_after_damage',
    )
    assert.equal(
      reaction.trigger.type,
      'self_health_below_after_damage',
    )
    if (
      reaction.trigger.type
      !== 'self_health_below_after_damage'
    ) {
      return
    }
    const state = createReactionState(
      'robust_physique',
      level,
    )
    const target = state.combatants[0]
    const source = state.combatants[1]
    assert.ok(target)
    assert.ok(source)
    const healthAboveThreshold = Math.ceil(
      target.stats.health
        * reaction.trigger.healthRatio,
    )
    const prepared = state.combatants.map((combatant) =>
      combatant.instanceId === target.instanceId
        ? {
            ...combatant,
            currentHealth: healthAboveThreshold,
          }
        : combatant
    )
    const result = executeDamageEvent(
      prepared,
      {
        actionId: 'damage:cross-threshold',
        sourceId: source.instanceId,
        targetId: target.instanceId,
        kind: 'active_skill',
        rawDamage: target.stats.health * 0.1,
      },
      state.nextEffectSequence,
    )
    const healed = result.combatants.find(
      ({ instanceId }) => instanceId === target.instanceId,
    )
    assert.ok(healed)
    assert.equal(result.effectExecutions, reaction.actions.length)
    assert.equal(
      healed.passiveRuntimeState.consumedEffectIds.length,
      1,
    )

    const repeated = executeDamageEvent(
      result.combatants.map((combatant) =>
        combatant.instanceId === target.instanceId
          ? {
              ...combatant,
              currentHealth: healthAboveThreshold,
              isAlive: true,
            }
          : combatant
      ),
      {
        actionId: 'damage:cross-threshold-again',
        sourceId: source.instanceId,
        targetId: target.instanceId,
        kind: 'active_skill',
        rawDamage: target.stats.health * 0.1,
      },
      result.nextEffectSequence,
    )
    assert.equal(repeated.effectExecutions, 0)
  })
}

for (const level of [3, 5]) {
  test(`iron stance level ${level} applies its status after the triggering basic damage`, () => {
    const reaction = getReaction(
      'iron_stance',
      level,
      'basic_attack_damage_received',
    )
    const statusAction = reaction.actions.find(
      ({ type }) => type === 'apply_status',
    )
    assert.ok(statusAction)
    assert.equal(statusAction.type, 'apply_status')
    const state = createReactionState('iron_stance', level)
    const target = state.combatants[0]
    const source = state.combatants[1]
    assert.ok(target)
    assert.ok(source)
    const request = {
      actionId: 'basic:first',
      sourceId: source.instanceId,
      targetId: target.instanceId,
      kind: 'basic_attack',
      rawDamage: source.stats.attack,
    } as const satisfies CombatDamageRequest
    const baseline = applyDamage(
      state.combatants,
      request,
      BATTLE_CONFIG,
    ).combatants.find(
      ({ instanceId }) => instanceId === target.instanceId,
    )
    assert.ok(baseline)
    const first = executeDamageEvent(
      state.combatants,
      request,
      state.nextEffectSequence,
    )
    const targetAfterFirst = first.combatants.find(
      ({ instanceId }) => instanceId === target.instanceId,
    )
    assert.ok(targetAfterFirst)
    assert.equal(
      targetAfterFirst.currentHealth,
      baseline.currentHealth,
    )
    const status = targetAfterFirst.statuses.find(
      ({ statusId }) =>
        statusId === statusAction.status.statusId,
    )
    assert.ok(status)
    assert.equal(
      status.remainingSeconds,
      statusAction.status.durationSeconds,
    )

    const second = executeDamageEvent(
      first.combatants,
      {
        actionId: 'basic:second',
        sourceId: source.instanceId,
        targetId: target.instanceId,
        kind: 'basic_attack',
        rawDamage: source.stats.attack,
      },
      first.nextEffectSequence,
    )
    const targetAfterSecond = second.combatants.find(
      ({ instanceId }) => instanceId === target.instanceId,
    )
    assert.ok(targetAfterSecond)
    assert.equal(
      targetAfterSecond.statuses.find(
        ({ statusId }) =>
          statusId === statusAction.status.statusId,
      )?.remainingSeconds,
      statusAction.status.durationSeconds,
    )
  })
}
