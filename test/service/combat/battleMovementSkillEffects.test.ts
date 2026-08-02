import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  BattleRunner,
} from '../../../src/service/combat/battle/BattleRunner.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import {
  executeSkillEffects,
} from '../../../src/service/combat/skills/executeSkillEffects.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

function executeShieldBash(
  casterX: number,
  targetX: number,
) {
  const state = createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'caster',
        activeSkillId: 'shield_bash',
        positionX: casterX,
        passiveAbilities: [{
          id: 'light_step',
          level: 3,
        }],
      })],
      [createCombatantSetup({
        instanceId: 'target',
        teamId: 'enemy',
        positionX: targetX,
        stats: { health: 1_000 },
        passiveAbilities: [{
          id: 'light_step',
          level: 3,
        }],
      })],
    ),
    BATTLE_CONFIG,
  )
  const caster = state.combatants.find(
    ({ instanceId }) => instanceId === 'caster',
  )
  assert.ok(caster)

  return executeSkillEffects({
    actionId: 'shield-bash-action',
    battleConfig: BATTLE_CONFIG,
    battleId: state.encounterId,
    castId: 'shield-bash-cast',
    combatants: state.combatants,
    deliveryDirection: null,
    hitTargetIds: [],
    nextEffectSequence: state.nextEffectSequence,
    resolvedSkill: caster.resolvedActiveSkill,
    selectedTargetId: 'target',
    simulationTimeSeconds: 0,
    sourceAttackPower: caster.stats.attack,
    sourceId: caster.instanceId,
    trigger: 'cast_complete',
  })
}

function hasLightStepGuard(
  result: ReturnType<typeof executeShieldBash>,
  combatantId: string,
): boolean {
  return result.combatants.find(
    ({ instanceId }) => instanceId === combatantId,
  )?.passiveRuntimeState.armedEffectIds.some(
    (effectId) => effectId.startsWith('light_step:'),
  ) ?? false
}

test('charges and received knockback both feed light step through the shared movement record', () => {
  const result = executeShieldBash(30, 50)

  assert.equal(hasLightStepGuard(result, 'caster'), true)
  assert.equal(hasLightStepGuard(result, 'target'), true)
})

test('forced displacement at the battlefield edge only counts the distance actually moved', () => {
  const targetX =
    BATTLE_CONFIG.battlefieldMaximumX
    - BATTLE_CONFIG.defaultPlayerUnitWidth / 2
  const result = executeShieldBash(targetX - 8, targetX)

  assert.equal(hasLightStepGuard(result, 'target'), false)
})

test('shield bash knockback follows cast geometry when attacking to the left', () => {
  const result = executeShieldBash(60, 40)
  const target = result.combatants.find(
    ({ instanceId }) => instanceId === 'target',
  )

  assert.ok(target)
  assert.ok(target.positionX < 40)
})

test('initial placement and overlap separation do not feed light step', () => {
  const sharedPositionX = 30
  const runner = new BattleRunner(
    createBattleSetup(
      [
        createCombatantSetup({
          instanceId: 'first-player',
          positionX: sharedPositionX,
          passiveAbilities: [{
            id: 'light_step',
            level: 3,
          }],
        }),
        createCombatantSetup({
          instanceId: 'second-player',
          positionX: sharedPositionX,
          passiveAbilities: [{
            id: 'light_step',
            level: 3,
          }],
        }),
      ],
      [createCombatantSetup({
        instanceId: 'enemy',
        teamId: 'enemy',
        positionX:
          sharedPositionX
          + BATTLE_CONFIG.defaultPlayerUnitWidth,
        stats: {
          health: 1_000,
          movementSpeed: Number.EPSILON,
        },
      })],
    ),
    BATTLE_CONFIG,
  )

  runner.advance(BATTLE_CONFIG.fixedStepSeconds)
  const players = runner.getSnapshot().combatants.filter(
    ({ teamId }) => teamId === 'player',
  )

  assert.ok(
    players.some(
      ({ positionX }) => positionX !== sharedPositionX,
    ),
  )
  assert.ok(
    players.every(
      ({ passiveRuntimeState }) =>
        Object.keys(
          passiveRuntimeState.countersByEffectId,
        ).length === 0,
    ),
  )
})

test('explosion displacement keeps spreading targets away from its impact point', () => {
  const state = createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'fireball-caster',
        activeSkillId: 'explosive_fireball',
        activeSkillLevel: 8,
        activeSkillBranch: 'C',
        positionX: 20,
      })],
      [
        createCombatantSetup({
          instanceId: 'left-target',
          teamId: 'enemy',
          positionX: 40,
          stats: { health: 1_000 },
        }),
        createCombatantSetup({
          instanceId: 'impact-target',
          teamId: 'enemy',
          positionX: 50,
          stats: { health: 1_000 },
        }),
        createCombatantSetup({
          instanceId: 'right-target',
          teamId: 'enemy',
          positionX: 60,
          stats: { health: 1_000 },
        }),
      ],
    ),
    BATTLE_CONFIG,
  )
  const caster = state.combatants.find(
    ({ instanceId }) => instanceId === 'fireball-caster',
  )
  assert.ok(caster)
  const result = executeSkillEffects({
    actionId: 'fireball-action',
    battleConfig: BATTLE_CONFIG,
    battleId: state.encounterId,
    castId: 'fireball-cast',
    combatants: state.combatants,
    deliveryDirection: 1,
    hitTargetIds: ['impact-target'],
    nextEffectSequence: state.nextEffectSequence,
    resolvedSkill: caster.resolvedActiveSkill,
    selectedTargetId: 'impact-target',
    simulationTimeSeconds: 0,
    sourceAttackPower: caster.stats.attack,
    sourceId: caster.instanceId,
    trigger: 'projectile_hit',
  })
  const left = result.combatants.find(
    ({ instanceId }) => instanceId === 'left-target',
  )
  const right = result.combatants.find(
    ({ instanceId }) => instanceId === 'right-target',
  )

  assert.ok(left)
  assert.ok(right)
  assert.ok(left.positionX < 40)
  assert.ok(right.positionX > 60)
})
