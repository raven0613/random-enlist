import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  ResolvedActiveSkillConfig,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import {
  applyDamageWithPassiveEffects,
} from '../../../src/service/combat/passives/applyDamageWithPassiveEffects.ts'
import {
  executeSkillEffects,
} from '../../../src/service/combat/skills/executeSkillEffects.ts'
import {
  resolveActiveSkillConfig,
} from '../../../src/service/combat/skills/resolveActiveSkillConfig.ts'
import {
  resolvePassiveAbilityConfig,
} from '../../../src/service/combat/passives/resolvePassiveAbilityConfig.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

test('tracking mark transfers unconsumed charges after the primary hit defeats its target', () => {
  const markerAttack = 100
  const skill = resolveActiveSkillConfig({
    branch: 'C',
    level: 8,
    skillId: 'tactical_mark',
  })
  const directDamage = skill.effects.find(
    ({ effectId }) => effectId === 'tactical_mark_damage',
  )

  assert.equal(directDamage?.type, 'damage')
  if (directDamage?.type !== 'damage') {
    throw new Error('Missing tactical mark direct damage effect')
  }

  const state = createBattleState(
    createBattleSetup(
      [
        createCombatantSetup({
          activeSkillBranch: 'C',
          activeSkillId: 'tactical_mark',
          activeSkillLevel: 8,
          instanceId: 'marker',
          positionX: 20,
          stats: {
            attack: markerAttack,
            defense: 0,
          },
        }),
        createCombatantSetup({
          instanceId: 'finisher',
          positionX: 22,
        }),
      ],
      [
        createCombatantSetup({
          instanceId: 'marked-target',
          positionX: 40,
          stats: {
            health:
              directDamage.damageMultiplier * markerAttack * 2,
            defense: 0,
          },
          teamId: 'enemy',
        }),
        createCombatantSetup({
          instanceId: 'transfer-target',
          positionX: 50,
          teamId: 'enemy',
        }),
      ],
    ),
    BATTLE_CONFIG,
  )
  const marked = executeSkillEffects({
    actionId: 'mark:tracking',
    battleConfig: BATTLE_CONFIG,
    battleId: state.encounterId,
    castId: 'cast:tracking',
    combatants: state.combatants,
    deliveryDirection: 1,
    hitTargetIds: ['marked-target'],
    nextEffectSequence: state.nextEffectSequence,
    projectileStage: 'main',
    resolvedSkill: skill,
    selectedTargetId: 'marked-target',
    simulationTimeSeconds: 1,
    sourceAttackPower: markerAttack,
    sourceId: 'marker',
    trigger: 'projectile_hit',
  })
  const originalMark = marked.combatants
    .find(({ instanceId }) => instanceId === 'marked-target')
    ?.statuses.find(
      ({ payload }) => payload.type === 'cooperative_mark',
    )
  assert.equal(originalMark?.payload.type, 'cooperative_mark')
  const defeated = applyDamageWithPassiveEffects({
    battleConfig: BATTLE_CONFIG,
    battleId: state.encounterId,
    combatants: marked.combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    nextEffectSequence: marked.nextEffectSequence,
    request: {
      actionId: 'finisher:1',
      damageSource: {
        type: 'active_skill',
        activeSkillId: 'test_finisher',
      },
      kind: 'active_skill',
      rawDamage: Number.MAX_SAFE_INTEGER,
      sourceId: 'finisher',
      targetId: 'marked-target',
    },
  })
  const transferred = defeated.combatants
    .find(({ instanceId }) => instanceId === 'transfer-target')
    ?.statuses.find(
      ({ payload }) => payload.type === 'cooperative_mark',
    )

  assert.ok(originalMark)
  assert.ok(transferred)
  assert.equal(transferred.sourceId, originalMark.sourceId)
  assert.equal(transferred.stacks, originalMark.stacks)
  assert.equal(transferred.transferCount, originalMark.transferCount + 1)
  assert.deepEqual(transferred.consumedByIds, [])
  assert.ok(
    defeated.events.some(
      (event) =>
        event.type === 'status_applied'
        && event.targetId === 'transfer-target',
    ),
  )
})

test('boundary-blocked displacement does not feed momentum recovery', () => {
  const maximumEnemyPosition =
    BATTLE_CONFIG.battlefieldMaximumX
    - BATTLE_CONFIG.defaultPlayerUnitWidth / 2
  const state = createBattleState(
    createBattleSetup(
      [
        createCombatantSetup({
          instanceId: 'holder',
          passiveAbilities: [{
            id: 'momentum_recovery',
            level: 5,
          }],
        }),
        createCombatantSetup({
          instanceId: 'pusher',
          positionX: 20,
        }),
      ],
      [createCombatantSetup({
        instanceId: 'boundary-target',
        positionX: maximumEnemyPosition,
        teamId: 'enemy',
      })],
    ),
    BATTLE_CONFIG,
  )
  const skill = {
    id: 'test_displacement',
    displayName: '測試位移',
    iconId: 'test_displacement',
    level: 1,
    branch: null,
    cooldownSeconds: 1,
    castSeconds: 0,
    targeting: {
      castRangeRatio: 1,
      priority: 'nearest_enemy',
      lockStrategy: 'per_action',
    },
    controlAccumulation: {
      stun: 'continue',
      sleep: 'continue',
    },
    delivery: { type: 'instant' },
    effects: [{
      effectId: 'test_knockback',
      trigger: 'cast_complete',
      target: { type: 'selected_target' },
      type: 'forced_displacement',
      direction: 'away_from_source',
      distance: 20,
    }],
  } as const satisfies ResolvedActiveSkillConfig
  const result = executeSkillEffects({
    actionId: 'push:blocked',
    battleConfig: BATTLE_CONFIG,
    battleId: state.encounterId,
    castId: 'cast:blocked',
    combatants: state.combatants,
    deliveryDirection: 1,
    hitTargetIds: [],
    nextEffectSequence: state.nextEffectSequence,
    resolvedSkill: skill,
    selectedTargetId: 'boundary-target',
    simulationTimeSeconds: 1,
    sourceAttackPower: 10,
    sourceId: 'pusher',
    trigger: 'cast_complete',
  })

  assert.equal(
    result.combatants.find(
      ({ instanceId }) => instanceId === 'holder',
    )?.activeSkillProgress,
    0,
  )
  const displacement = result.events.flatMap(
    (event) =>
      event.type === 'forced_displacement'
        ? [event]
        : [],
  )[0]
  assert.equal(displacement?.distance, 0)
})

test('cooperative mark kill credit triggers the marker source defeat passive', () => {
  const passiveLevel = 3
  const state = createBattleState(
    createBattleSetup(
      [
        createCombatantSetup({
          activeSkillId: 'tactical_mark',
          instanceId: 'marker',
          passiveAbilities: [{
            id: 'victory_pursuit',
            level: passiveLevel,
          }],
          stats: {
            attack: 100,
            defense: 0,
          },
        }),
        createCombatantSetup({
          instanceId: 'consumer',
        }),
      ],
      [createCombatantSetup({
        instanceId: 'target',
        stats: {
          health: 150,
          defense: 0,
        },
        teamId: 'enemy',
      })],
    ),
    BATTLE_CONFIG,
  )
  const skill = resolveActiveSkillConfig({
    branch: null,
    level: 1,
    skillId: 'tactical_mark',
  })
  const marked = executeSkillEffects({
    actionId: 'mark:kill-credit',
    battleConfig: BATTLE_CONFIG,
    battleId: state.encounterId,
    castId: 'cast:kill-credit',
    combatants: state.combatants,
    deliveryDirection: 1,
    hitTargetIds: ['target'],
    nextEffectSequence: state.nextEffectSequence,
    resolvedSkill: skill,
    selectedTargetId: 'target',
    simulationTimeSeconds: 1,
    sourceAttackPower: 100,
    sourceId: 'marker',
    trigger: 'projectile_hit',
  })
  const consumed = applyDamageWithPassiveEffects({
    battleConfig: BATTLE_CONFIG,
    battleId: state.encounterId,
    combatants: marked.combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    nextEffectSequence: marked.nextEffectSequence,
    request: {
      actionId: 'consumer:hit',
      damageSource: {
        type: 'active_skill',
        activeSkillId: 'consumer_hit',
      },
      kind: 'active_skill',
      rawDamage: 40,
      sourceId: 'consumer',
      targetId: 'target',
    },
  })
  const progressRatio = resolvePassiveAbilityConfig({
    level: passiveLevel,
    passiveAbilityId: 'victory_pursuit',
  }).effects.flatMap((effect) =>
    effect.type === 'reaction'
    && effect.trigger.type === 'target_defeated'
      ? effect.actions.flatMap((action) =>
          action.type === 'grant_active_skill_progress'
            ? [action.ratio]
            : []
        )
      : []
  )[0]
  assert.ok(progressRatio)

  assert.equal(
    consumed.combatants.find(
      ({ instanceId }) => instanceId === 'target',
    )?.isAlive,
    false,
  )
  assert.equal(
    consumed.combatants.find(
      ({ instanceId }) => instanceId === 'marker',
    )?.activeSkillProgress,
    progressRatio,
  )
})
