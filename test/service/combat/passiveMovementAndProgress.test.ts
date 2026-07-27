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
  executePassiveEffects,
} from '../../../src/service/combat/passives/executePassiveEffects.ts'
import {
  resolvePassiveAbilityConfig,
} from '../../../src/service/combat/passives/resolvePassiveAbilityConfig.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

for (const level of [3, 5]) {
  test(`light step level ${level} triggers once per continuous autonomous movement segment`, () => {
    const reaction = resolvePassiveAbilityConfig({
      level,
      passiveAbilityId: 'light_step',
    }).effects.find(
      (effect) =>
        effect.type === 'reaction'
        && effect.trigger.type
          === 'autonomous_movement_distance_reached',
    )
    assert.ok(reaction)
    assert.equal(reaction.type, 'reaction')
    assert.equal(
      reaction.trigger.type,
      'autonomous_movement_distance_reached',
    )
    if (
      reaction.type !== 'reaction'
      || reaction.trigger.type
        !== 'autonomous_movement_distance_reached'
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
      distance: number,
      sequence: number,
    ) => executePassiveEffects({
      battleConfig: BATTLE_CONFIG,
      battleId: state.encounterId,
      combatants,
      effectExecutionBudget:
        BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
      event: {
        type: 'autonomous_movement',
        actionId: `movement:${sequence}`,
        sourceId: source.instanceId,
        targetId: source.instanceId,
        distance,
      },
      nextEffectSequence: sequence,
    })

    const first = executeMovement(
      state.combatants,
      reaction.trigger.distance / 2,
      state.nextEffectSequence,
    )
    assert.equal(first.effectExecutions, 0)
    const triggered = executeMovement(
      first.combatants,
      reaction.trigger.distance / 2,
      first.nextEffectSequence,
    )
    assert.equal(
      triggered.effectExecutions,
      reaction.actions.length,
    )
    const sameSegment = executeMovement(
      triggered.combatants,
      reaction.trigger.distance,
      triggered.nextEffectSequence,
    )
    assert.equal(sameSegment.effectExecutions, 0)
    const stopped = executeMovement(
      sameSegment.combatants,
      0,
      sameSegment.nextEffectSequence,
    )
    const nextSegment = executeMovement(
      stopped.combatants,
      reaction.trigger.distance,
      stopped.nextEffectSequence,
    )
    assert.equal(
      nextSegment.effectExecutions,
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
