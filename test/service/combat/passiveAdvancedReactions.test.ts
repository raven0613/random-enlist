import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  PassiveAbilityReactionDefinition,
} from '../../../src/configs/combat/passiveAbilities.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import type {
  CombatDamageResult,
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
  passiveAbilityId: 'victory_pursuit' | 'rescue_instinct',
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

function createDamageResult(
  actionId: string,
  sourceId: string,
  targetId: string,
  defeated: boolean,
): CombatDamageResult {
  return {
    actionId,
    sourceId,
    targetId,
    kind: 'active_skill',
    rawDamage: 100,
    finalDamage: 100,
    shieldAbsorbed: 0,
    actualHealthDamage: 100,
    defeated,
  }
}

function executeDamageGroup(
  combatants: readonly CombatantState[],
  sourceId: string,
  groupId: string,
  damageResults: readonly CombatDamageResult[],
) {
  return executePassiveEffects({
    battleConfig: BATTLE_CONFIG,
    battleId: 'advanced-passive-test',
    combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    event: {
      type: 'damage_group_completed',
      actionId: 'shared-action',
      groupId,
      sourceId,
      damageRecords: damageResults.map((damageResult) => ({
        damageResult,
        targetHealthBeforeDamage: 100,
      })),
    },
    nextEffectSequence: 1,
  })
}

for (const level of [3, 5]) {
  test(`victory pursuit level ${level} grants configured progress once for a multi-defeat group`, () => {
    const reaction = getReaction(
      'victory_pursuit',
      level,
      'target_defeated',
    )
    const progressAction = reaction.actions.find(
      ({ type }) => type === 'grant_active_skill_progress',
    )
    assert.ok(progressAction)
    assert.equal(
      progressAction.type,
      'grant_active_skill_progress',
    )
    const state = createBattleState(
      createBattleSetup(
        [createCombatantSetup({
          passiveAbilities: [{
            id: 'victory_pursuit',
            level,
          }],
        })],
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
    const source = state.combatants[0]
    assert.ok(source)
    const defeatedCombatants = state.combatants.map(
      (combatant) =>
        combatant.teamId === 'enemy'
          ? {
              ...combatant,
              currentHealth: 0,
              isAlive: false,
            }
          : combatant,
    )
    const damageResults = defeatedCombatants
      .filter(({ teamId }) => teamId === 'enemy')
      .map(({ instanceId }) =>
        createDamageResult(
          'shared-action',
          source.instanceId,
          instanceId,
          true,
        )
      )
    const first = executeDamageGroup(
      defeatedCombatants,
      source.instanceId,
      'group:first',
      damageResults,
    )
    const sourceAfterFirst = first.combatants.find(
      ({ instanceId }) => instanceId === source.instanceId,
    )
    assert.ok(sourceAfterFirst)
    assert.equal(
      sourceAfterFirst.activeSkillProgress,
      progressAction.ratio,
    )

    const repeated = executeDamageGroup(
      first.combatants,
      source.instanceId,
      'group:first',
      damageResults,
    )
    const sourceAfterRepeat = repeated.combatants.find(
      ({ instanceId }) => instanceId === source.instanceId,
    )
    assert.ok(sourceAfterRepeat)
    assert.equal(
      sourceAfterRepeat.activeSkillProgress,
      progressAction.ratio,
    )
  })
}

for (const level of [1, 2, 3, 4, 5]) {
  test(`rescue instinct level ${level} shields the lowest-ratio wounded ally once`, () => {
    const shieldReaction = getReaction(
      'rescue_instinct',
      level,
      'other_ally_health_below_after_damage',
    )
    const shieldAction = shieldReaction.actions.find(
      ({ type }) => type === 'apply_status',
    )
    const progressAction = resolvePassiveAbilityConfig({
      level,
      passiveAbilityId: 'rescue_instinct',
    }).effects.flatMap((effect) =>
      effect.type === 'reaction'
        ? effect.actions.filter(
            ({ type }) =>
              type === 'grant_active_skill_progress',
          )
        : []
    )[0]
    assert.ok(shieldAction)
    assert.equal(shieldAction.type, 'apply_status')
    assert.equal(
      shieldReaction.trigger.type,
      'other_ally_health_below_after_damage',
    )
    if (
      shieldAction.type !== 'apply_status'
      || shieldReaction.trigger.type
        !== 'other_ally_health_below_after_damage'
    ) {
      return
    }
    const healthRatio = shieldReaction.trigger.healthRatio
    const state = createBattleState(
      createBattleSetup(
        [
          createCombatantSetup({
            instanceId: 'rescuer',
            passiveAbilities: [{
              id: 'rescue_instinct',
              level,
            }],
          }),
          createCombatantSetup({
            instanceId: 'ally-a',
          }),
          createCombatantSetup({
            instanceId: 'ally-b',
          }),
        ],
        [createCombatantSetup({
          instanceId: 'enemy',
          teamId: 'enemy',
        })],
      ),
      BATTLE_CONFIG,
    )
    const rescuer = state.combatants.find(
      ({ instanceId }) => instanceId === 'rescuer',
    )
    const enemy = state.combatants.find(
      ({ instanceId }) => instanceId === 'enemy',
    )
    assert.ok(rescuer)
    assert.ok(enemy)
    const wounded = state.combatants.map((combatant) => {
      if (combatant.instanceId === 'ally-a') {
        return {
          ...combatant,
          currentHealth:
            combatant.stats.health
            * healthRatio
            * (level === 1 ? 0.5 : 0.8),
        }
      }

      if (combatant.instanceId === 'ally-b') {
        return {
          ...combatant,
          currentHealth:
            level === 5
              ? 0
              : combatant.stats.health
                * healthRatio
                * 0.5,
          isAlive: level !== 5,
        }
      }

      return combatant
    })
    const records = wounded
      .filter(({ instanceId }) =>
        instanceId === 'ally-a'
        || instanceId === 'ally-b'
      )
      .map((combatant) =>
        createDamageResult(
          'enemy-area',
          enemy.instanceId,
          combatant.instanceId,
          !combatant.isAlive,
        )
      )
    const result = executeDamageGroup(
      wounded,
      enemy.instanceId,
      'rescue-group',
      records,
    )
    const rescuedAllyId =
      level === 1 || level === 5 ? 'ally-a' : 'ally-b'
    const otherAllyId =
      rescuedAllyId === 'ally-a' ? 'ally-b' : 'ally-a'
    const rescuedAlly = result.combatants.find(
      ({ instanceId }) => instanceId === rescuedAllyId,
    )
    const otherAlly = result.combatants.find(
      ({ instanceId }) => instanceId === otherAllyId,
    )
    assert.ok(rescuedAlly)
    assert.ok(otherAlly)
    const rescuerAfter = result.combatants.find(
      ({ instanceId }) => instanceId === rescuer.instanceId,
    )
    assert.ok(rescuerAfter)
    assert.equal(
      rescuerAfter.activeSkillProgress,
      progressAction?.type === 'grant_active_skill_progress'
        ? progressAction.ratio
        : 0,
    )
    const shield = rescuedAlly.statuses.find(
      ({ statusId }) =>
        statusId === shieldAction.status.statusId,
    )
    assert.ok(shield)
    assert.equal(
      shield.remainingShield,
      rescuer.stats.defense
        * (
          shieldAction.status.payload.type === 'shield'
            ? shieldAction.status.payload.amountMultiplier
            : 0
        ),
    )
    assert.equal(
      otherAlly.statuses.some(
        ({ statusId }) =>
          statusId === shieldAction.status.statusId,
      ),
      false,
    )

    const repeated = executeDamageGroup(
      result.combatants,
      enemy.instanceId,
      'rescue-group:later',
      records,
    )
    assert.equal(repeated.effectExecutions, 0)
  })
}
