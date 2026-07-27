import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  advanceAreaEffects,
} from '../../../src/service/combat/battle/advanceAreaEffects.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import {
  resolveProjectileImpact,
} from '../../../src/service/combat/battle/resolveProjectileImpact.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

function createAreaState() {
  return createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'caster',
        activeSkillId: 'explosive_fireball',
        activeSkillLevel: 8,
        activeSkillBranch: 'B',
        positionX: 30,
        stats: {
          attack: 100,
        },
      })],
      [
        createCombatantSetup({
          instanceId: 'impact-target',
          teamId: 'enemy',
          positionX: 40,
          stats: {
            health: 5_000,
            defense: 0,
          },
        }),
        createCombatantSetup({
          instanceId: 'area-target',
          teamId: 'enemy',
          positionX: 45,
          stats: {
            health: 5_000,
            defense: 0,
          },
        }),
      ],
    ),
    BATTLE_CONFIG,
  )
}

test('a generated damage area keeps ticking after its source dies and expires independently', () => {
  const state = createAreaState()
  const caster = state.combatants.find(
    ({ instanceId }) => instanceId === 'caster',
  )

  assert.ok(caster)
  assert.equal(
    caster.resolvedActiveSkill.delivery.type,
    'projectile',
  )

  if (caster.resolvedActiveSkill.delivery.type !== 'projectile') {
    throw new Error('Expected projectile delivery')
  }

  const impact = resolveProjectileImpact({
    battleConfig: BATTLE_CONFIG,
    battleId: 'area-test',
    combatants: state.combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    impactTargetId: 'impact-target',
    nextEffectSequence: 1,
    projectile: {
      id: 'fireball',
      sourceId: caster.instanceId,
      sourceTeamId: caster.teamId,
      targetId: 'impact-target',
      positionX: caster.positionX,
      direction: 1,
      speed: caster.resolvedActiveSkill.delivery.speed,
      collisionWidth:
        caster.resolvedActiveSkill.delivery.collisionWidth,
      maximumDistance:
        caster.resolvedActiveSkill.delivery.maximumDistance,
      maximumLifetimeSeconds:
        caster.resolvedActiveSkill.delivery
          .maximumLifetimeSeconds,
      travelledDistance: 0,
      elapsedSeconds: 0,
      interception:
        caster.resolvedActiveSkill.delivery.interception,
      payload: {
        type: 'active_skill',
        actionId: 'area-action',
        castId: 'area-cast',
        resolvedSkill: caster.resolvedActiveSkill,
        selectedTargetId: 'impact-target',
        simulationTimeSeconds: 1,
        sourceAttackAttribute: caster.stats.attack,
        sourceAttackPower: caster.stats.attack,
        sourceDefensePower: caster.stats.defense,
        sourceHealingPower: caster.stats.attack,
        sourceStatusStacks: {},
        projectileStage: 'main',
      },
    },
    simulationTimeSeconds: 1,
  })
  const combatantsWithDeadSource = impact.combatants.map(
    (combatant) =>
      combatant.instanceId === caster.instanceId
        ? {
            ...combatant,
            currentHealth: 0,
            isAlive: false,
          }
        : combatant,
  )
  const targetBefore = combatantsWithDeadSource.find(
    ({ instanceId }) => instanceId === 'area-target',
  )
  const ticked = advanceAreaEffects({
    areas: impact.spawnedAreas,
    battleConfig: BATTLE_CONFIG,
    combatants: combatantsWithDeadSource,
    elapsedSeconds: 1,
  })
  const targetAfter = ticked.combatants.find(
    ({ instanceId }) => instanceId === 'area-target',
  )

  assert.ok(targetBefore)
  assert.ok(targetAfter)
  assert.ok(targetAfter.currentHealth < targetBefore.currentHealth)
  assert.equal(ticked.areas.length, 1)

  const expired = advanceAreaEffects({
    areas: ticked.areas,
    battleConfig: BATTLE_CONFIG,
    combatants: ticked.combatants,
    elapsedSeconds: Number.MAX_SAFE_INTEGER,
  })

  assert.deepEqual(expired.areas, [])
})
