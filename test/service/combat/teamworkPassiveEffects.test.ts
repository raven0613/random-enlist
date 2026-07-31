import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import {
  resolvePassiveAbilityConfig,
} from '../../../src/service/combat/passives/resolvePassiveAbilityConfig.ts'
import {
  applyHealingWithPassiveEffects,
  executePassiveEffects,
} from '../../../src/service/combat/passives/executePassiveEffects.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

function createMomentumState(level = 5) {
  return createBattleState(
    createBattleSetup(
      [
        createCombatantSetup({
          instanceId: 'holder',
          passiveAbilities: [{
            id: 'momentum_recovery',
            level,
          }],
        }),
        createCombatantSetup({
          instanceId: 'ally',
        }),
      ],
      [
        createCombatantSetup({
          instanceId: 'enemy-a',
          teamId: 'enemy',
        }),
        createCombatantSetup({
          instanceId: 'enemy-b',
          teamId: 'enemy',
        }),
      ],
    ),
    BATTLE_CONFIG,
  )
}

test('momentum recovery triggers once per allied action and respects its interval', () => {
  const state = createMomentumState()
  const reactions = resolvePassiveAbilityConfig({
    level: 5,
    passiveAbilityId: 'momentum_recovery',
  }).effects.flatMap((effect) =>
    effect.type === 'reaction'
    && effect.trigger.type
      === 'other_ally_forced_displacement'
      ? [effect]
      : []
  )
  const expectedProgress = reactions.reduce(
    (total, reaction) =>
      total + reaction.actions.reduce(
        (actionTotal, action) =>
          action.type === 'grant_active_skill_progress'
          && (action.minimumMovedTargets ?? 0) <= 2
            ? actionTotal + action.ratio
            : actionTotal,
        0,
      ),
    0,
  )
  const interval = reactions[0]?.trigger.type
    === 'other_ally_forced_displacement'
    ? reactions[0].trigger.internalCooldownSeconds
    : 0
  const execute = (
    combatants: typeof state.combatants,
    simulationTimeSeconds: number,
    actionId: string,
  ) => executePassiveEffects({
    battleConfig: BATTLE_CONFIG,
    battleId: state.encounterId,
    combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    event: {
      type: 'forced_displacement_completed',
      actionId,
      sourceId: 'ally',
      movedTargetIds: ['enemy-a', 'enemy-b'],
      simulationTimeSeconds,
    },
    nextEffectSequence: state.nextEffectSequence,
  })

  const first = execute(state.combatants, 10, 'action:1')
  assert.equal(
    first.combatants.find(
      ({ instanceId }) => instanceId === 'holder',
    )?.activeSkillProgress,
    expectedProgress,
  )

  const duringInterval = execute(
    first.combatants,
    10 + interval - 0.01,
    'action:2',
  )
  assert.equal(
    duringInterval.combatants.find(
      ({ instanceId }) => instanceId === 'holder',
    )?.activeSkillProgress,
    expectedProgress,
  )

  const ready = execute(
    duringInterval.combatants,
    10 + interval,
    'action:3',
  )
  assert.equal(
    ready.combatants.find(
      ({ instanceId }) => instanceId === 'holder',
    )?.activeSkillProgress,
    expectedProgress * 2,
  )
})

test('momentum recovery ignores self displacement, zero movement, and a full skill bar', () => {
  const state = createMomentumState(1)
  const configuredRatio = resolvePassiveAbilityConfig({
    level: 1,
    passiveAbilityId: 'momentum_recovery',
  }).effects.flatMap((effect) =>
    effect.type === 'reaction'
      ? effect.actions.flatMap((action) =>
          action.type === 'grant_active_skill_progress'
            ? [action.ratio]
            : []
        )
      : []
  )[0]
  assert.ok(configuredRatio)
  const full = state.combatants.map((combatant) =>
    combatant.instanceId === 'holder'
      ? {
          ...combatant,
          activeSkillProgress: 1,
        }
      : combatant
  )
  const execute = (
    combatants: typeof state.combatants,
    sourceId: string,
    movedTargetIds: readonly string[],
    simulationTimeSeconds: number,
  ) => executePassiveEffects({
    battleConfig: BATTLE_CONFIG,
    battleId: state.encounterId,
    combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    event: {
      type: 'forced_displacement_completed',
      actionId: `action:${simulationTimeSeconds}`,
      sourceId,
      movedTargetIds,
      simulationTimeSeconds,
    },
    nextEffectSequence: state.nextEffectSequence,
  })

  assert.equal(
    execute(state.combatants, 'holder', ['enemy-a'], 1)
      .effectExecutions,
    0,
  )
  assert.equal(
    execute(state.combatants, 'ally', [], 2)
      .effectExecutions,
    0,
  )
  const whileFull = execute(full, 'ally', ['enemy-a'], 3)
  assert.equal(whileFull.effectExecutions, 0)
  const spent = whileFull.combatants.map((combatant) =>
    combatant.instanceId === 'holder'
      ? {
          ...combatant,
          activeSkillProgress: 0,
        }
      : combatant
  )
  const immediatelyAfterSpend = execute(
    spent,
    'ally',
    ['enemy-a'],
    3.1,
  )
  assert.equal(
    immediatelyAfterSpend.combatants.find(
      ({ instanceId }) => instanceId === 'holder',
    )?.activeSkillProgress,
    configuredRatio,
  )
})

function createOverflowState(
  sourceId = 'ally',
  level = 5,
) {
  const state = createBattleState(
    createBattleSetup(
      [
        createCombatantSetup({
          instanceId: 'holder',
          passiveAbilities: [{
            id: 'overflow_care',
            level,
          }],
        }),
        ...(sourceId === 'holder'
          ? []
          : [createCombatantSetup({
              instanceId: sourceId,
            })]),
      ],
      [createCombatantSetup({
        instanceId: 'enemy',
        teamId: 'enemy',
      })],
    ),
    BATTLE_CONFIG,
  )
  const thresholdReaction = state.combatants
    .find(({ instanceId }) => instanceId === 'holder')
    ?.passiveCombatProfile.reactions
    .find(
      ({ effect }) =>
        effect.trigger.type === 'healing_threshold_crossed',
    )
  if (
    thresholdReaction?.effect.trigger.type
      !== 'healing_threshold_crossed'
  ) {
    throw new Error('Missing overflow healing threshold')
  }
  const thresholdRatio =
    thresholdReaction.effect.trigger.healthRatio

  return {
    ...state,
    combatants: state.combatants.map((combatant) =>
      combatant.instanceId === 'holder'
        ? {
            ...combatant,
            currentHealth:
              combatant.stats.health * thresholdRatio - 5,
          }
        : combatant
    ),
  }
}

test('overflow care applies received healing before threshold and creates a capped shield', () => {
  const state = createOverflowState()
  const before = state.combatants.find(
    ({ instanceId }) => instanceId === 'holder',
  )
  assert.ok(before)
  const requestedAmount = 10
  const result = applyHealingWithPassiveEffects({
    actionId: 'heal:1',
    battleConfig: BATTLE_CONFIG,
    battleId: state.encounterId,
    combatants: state.combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    effectSource: {
      type: 'active_skill',
      activeSkillId: 'emergency_heal',
    },
    nextEffectSequence: state.nextEffectSequence,
    requestedAmount,
    simulationTimeSeconds: 5,
    sourceId: 'ally',
    targetId: 'holder',
  })
  const holder = result.combatants.find(
    ({ instanceId }) => instanceId === 'holder',
  )
  const shield = holder?.statuses.find(
    ({ statusId }) => statusId === 'overflow_care_shield',
  )
  const shieldReaction = before.passiveCombatProfile.reactions
    .find(
      ({ effect }) =>
        effect.trigger.type === 'healing_threshold_crossed',
    )?.effect
  assert.equal(shieldReaction?.type, 'reaction')
  const shieldAction = shieldReaction?.actions.find(
    ({ type }) => type === 'apply_healing_ratio_shield',
  )
  assert.equal(
    shieldAction?.type,
    'apply_healing_ratio_shield',
  )
  if (shieldAction?.type !== 'apply_healing_ratio_shield') {
    return
  }
  const expectedHealing = Math.round(
    requestedAmount
      * before.passiveCombatProfile.receivedHealingMultiplier,
  )
  const expectedShield = Math.min(
    expectedHealing * shieldAction.healingRatio,
    before.stats.health * shieldAction.maximumHealthRatio,
  )

  assert.equal(
    holder?.currentHealth,
    before.currentHealth + expectedHealing,
  )
  assert.equal(result.healedAmount, expectedHealing)
  assert.ok(
    shield?.remainingShield !== null
    && shield?.remainingShield !== undefined
    && Math.abs(
      shield.remainingShield - expectedShield,
    ) < 0.000_001,
  )
  assert.equal(
    shield?.remainingSeconds,
    shieldAction.durationSeconds,
  )
})

test('overflow care boosts self healing without creating its ally-only shield', () => {
  const state = createOverflowState('holder', 3)
  const before = state.combatants.find(
    ({ instanceId }) => instanceId === 'holder',
  )
  assert.ok(before)
  const requestedAmount = 10
  const result = applyHealingWithPassiveEffects({
    actionId: 'heal:self',
    battleConfig: BATTLE_CONFIG,
    battleId: state.encounterId,
    combatants: state.combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    effectSource: {
      type: 'active_skill',
      activeSkillId: 'self_heal',
    },
    nextEffectSequence: state.nextEffectSequence,
    requestedAmount,
    simulationTimeSeconds: 5,
    sourceId: 'holder',
    targetId: 'holder',
  })
  const holder = result.combatants.find(
    ({ instanceId }) => instanceId === 'holder',
  )

  assert.equal(
    holder?.currentHealth,
    before.currentHealth + Math.round(
      requestedAmount
        * before.passiveCombatProfile
          .receivedHealingMultiplier,
    ),
  )
  assert.equal(
    holder?.statuses.some(
      ({ statusId }) => statusId === 'overflow_care_shield',
    ),
    false,
  )
})

test('overflow care refreshes its shield duration without stacking a weaker shield', () => {
  const state = createOverflowState()
  const holderBefore = state.combatants.find(
    ({ instanceId }) => instanceId === 'holder',
  )
  assert.ok(holderBefore)
  const reaction = holderBefore.passiveCombatProfile.reactions
    .find(
      ({ effect }) =>
        effect.trigger.type === 'healing_threshold_crossed',
    )?.effect
  assert.equal(reaction?.type, 'reaction')
  if (
    reaction?.type !== 'reaction'
    || reaction.trigger.type !== 'healing_threshold_crossed'
  ) {
    return
  }
  const trigger = reaction.trigger
  const action = reaction.actions.find(
    ({ type }) => type === 'apply_healing_ratio_shield',
  )
  assert.equal(action?.type, 'apply_healing_ratio_shield')
  if (action?.type !== 'apply_healing_ratio_shield') {
    return
  }
  const first = applyHealingWithPassiveEffects({
    actionId: 'heal:first',
    battleConfig: BATTLE_CONFIG,
    battleId: state.encounterId,
    combatants: state.combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    effectSource: {
      type: 'active_skill',
      activeSkillId: 'emergency_heal',
    },
    nextEffectSequence: state.nextEffectSequence,
    requestedAmount: 20,
    simulationTimeSeconds: 1,
    sourceId: 'ally',
    targetId: 'holder',
  })
  const firstShield = first.combatants
    .find(({ instanceId }) => instanceId === 'holder')
    ?.statuses.find(
      ({ statusId }) => statusId === action.statusId,
    )
  assert.ok(firstShield?.remainingShield)
  const resetBelowThreshold = first.combatants.map(
    (combatant) =>
      combatant.instanceId !== 'holder'
        ? combatant
        : {
            ...combatant,
            currentHealth:
              combatant.stats.health
              * trigger.healthRatio - 1,
            statuses: combatant.statuses.map((status) =>
              status.statusId === action.statusId
                ? {
                    ...status,
                    remainingSeconds: 0.25,
                  }
                : status
            ),
          },
  )
  const second = applyHealingWithPassiveEffects({
    actionId: 'heal:second',
    battleConfig: BATTLE_CONFIG,
    battleId: state.encounterId,
    combatants: resetBelowThreshold,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    effectSource: {
      type: 'active_skill',
      activeSkillId: 'emergency_heal',
    },
    nextEffectSequence: first.nextEffectSequence,
    requestedAmount: 2,
    simulationTimeSeconds:
      1 + trigger.internalCooldownSeconds,
    sourceId: 'ally',
    targetId: 'holder',
  })
  const refreshedShield = second.combatants
    .find(({ instanceId }) => instanceId === 'holder')
    ?.statuses.find(
      ({ statusId }) => statusId === action.statusId,
    )

  assert.equal(
    refreshedShield?.remainingShield,
    firstShield.remainingShield,
  )
  assert.equal(
    refreshedShield?.remainingSeconds,
    action.durationSeconds,
  )
})
