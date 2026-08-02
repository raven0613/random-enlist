import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  tryStartActiveSkills,
} from '../../../src/service/combat/battle/advanceActiveSkills.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import {
  applyDamage,
} from '../../../src/service/combat/battle/applyCombatDamage.ts'
import {
  executePassiveEffects,
} from '../../../src/service/combat/passives/executePassiveEffects.ts'
import {
  executeMovementPassives,
} from '../../../src/service/combat/passives/executeMovementPassives.ts'
import {
  resolvePassiveAbilityConfig,
} from '../../../src/service/combat/passives/resolvePassiveAbilityConfig.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

for (const level of [3, 5]) {
  test(`light step level ${level} adds each actual movement segment instead of net displacement`, () => {
    const reaction = resolvePassiveAbilityConfig({
      level,
      passiveAbilityId: 'light_step',
    }).effects.find(
      (effect) =>
        effect.type === 'reaction'
        && effect.trigger.type
          === 'movement_distance_reached',
    )
    assert.ok(reaction)
    assert.equal(reaction.type, 'reaction')
    assert.equal(
      reaction.trigger.type,
      'movement_distance_reached',
    )
    if (
      reaction.type !== 'reaction'
      || reaction.trigger.type
        !== 'movement_distance_reached'
    ) {
      return
    }
    const state = createBattleState(
      createBattleSetup(
        [createCombatantSetup({
          passiveAbilities: [{
            id: 'light_step',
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
    const source = state.combatants[0]
    assert.ok(source)
    const executeMovement = (
      combatants: typeof state.combatants,
      fromPositionX: number,
      toPositionX: number,
      sequence: number,
    ) => executeMovementPassives({
      battleConfig: BATTLE_CONFIG,
      battleId: state.encounterId,
      combatants,
      effectExecutionBudget:
        BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
      movements: [{
        combatantId: source.instanceId,
        cause: 'forced',
        fromPositionX,
        toPositionX,
      }],
      nextEffectSequence: sequence,
      simulationTimeSeconds: 0,
    })

    const firstDistance = reaction.trigger.distance * 2 / 3
    const secondDistance = reaction.trigger.distance / 2
    const first = executeMovement(
      state.combatants,
      0,
      firstDistance,
      state.nextEffectSequence,
    )
    assert.equal(first.effectExecutions, 0)
    const triggered = executeMovement(
      first.combatants,
      firstDistance,
      firstDistance - secondDistance,
      first.nextEffectSequence,
    )
    assert.equal(
      triggered.effectExecutions,
      reaction.actions.length,
    )

    const holder = triggered.combatants.find(
      ({ instanceId }) => instanceId === source.instanceId,
    )
    assert.ok(holder)
    assert.equal(
      Object.values(
        holder.passiveRuntimeState.countersByEffectId,
      )[0],
      firstDistance + secondDistance,
    )

    const enemy = triggered.combatants.find(
      ({ teamId }) => teamId === 'enemy',
    )
    assert.ok(enemy)
    const damaged = applyDamage(
      triggered.combatants,
      {
        actionId: 'consume-light-step',
        sourceId: enemy.instanceId,
        targetId: source.instanceId,
        kind: 'basic_attack',
        rawDamage: enemy.stats.attack,
      },
      BATTLE_CONFIG,
    )
    assert.ok(damaged.damageResult)
    const consumed = executePassiveEffects({
      battleConfig: BATTLE_CONFIG,
      battleId: state.encounterId,
      combatants: damaged.combatants,
      effectExecutionBudget:
        BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
      event: {
        type: 'damage_completed',
        damageResult: damaged.damageResult,
        targetHealthBeforeDamage: source.currentHealth,
      },
      nextEffectSequence: triggered.nextEffectSequence,
    })
    const rearmed = executeMovement(
      consumed.combatants,
      0,
      reaction.trigger.distance,
      consumed.nextEffectSequence,
    )
    assert.equal(
      rearmed.effectExecutions,
      reaction.actions.length,
    )
  })
}

for (const level of [3, 5]) {
  test(`calm focus level ${level} starts and spends at its configured progress floor`, () => {
    const floorEffect = resolvePassiveAbilityConfig({
      level,
      passiveAbilityId: 'calm_focus',
    }).effects.find(
      ({ type }) => type === 'active_skill_progress_floor',
    )
    assert.ok(floorEffect)
    assert.equal(
      floorEffect.type,
      'active_skill_progress_floor',
    )
    const state = createBattleState(
      createBattleSetup(
        [createCombatantSetup({
          positionX: 30,
          passiveAbilities: [{
            id: 'calm_focus',
            level,
          }],
        })],
        [createCombatantSetup({
          instanceId: 'enemy',
          positionX: 34,
          teamId: 'enemy',
        })],
      ),
      BATTLE_CONFIG,
    )
    const source = state.combatants[0]
    assert.ok(source)
    assert.equal(
      source.activeSkillProgress,
      floorEffect.ratio,
    )
    const ready = state.combatants.map((combatant) =>
      combatant.instanceId === source.instanceId
        ? {
            ...combatant,
            activeSkillProgress: 1,
          }
        : combatant
    )
    const started = tryStartActiveSkills(
      ready,
      BATTLE_CONFIG,
    )
    const sourceAfterSpend = started.combatants.find(
      ({ instanceId }) => instanceId === source.instanceId,
    )
    assert.ok(sourceAfterSpend)
    assert.equal(
      sourceAfterSpend.activeSkillProgress,
      floorEffect.ratio,
    )
  })
}
