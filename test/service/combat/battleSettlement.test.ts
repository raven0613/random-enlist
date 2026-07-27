import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  advanceBattleStep,
} from '../../../src/service/combat/battle/advanceBattleStep.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import {
  applyStatus,
} from '../../../src/service/combat/statuses/applyStatus.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'
import type {
  BattleState,
  CombatantState,
} from '../../../src/service/combat/battle/combatTypes.ts'

function applySettlementStun(
  target: CombatantState,
  durationSeconds: number,
): CombatantState {
  return applyStatus({
    definition: {
      statusId: 'settlement_stun',
      tags: ['control', 'debuff'],
      durationSeconds,
      maximumStacks: 1,
      stackingGroup: 'settlement_stun',
      stackingScope: 'per_source_target',
      stackingPolicy: 'independent',
      sourceDeathPolicy: 'persist',
      payload: {
        type: 'control',
        controlType: 'stun',
      },
    },
    instanceId: 'status:settlement-stun',
    sourceAttackPower: 1,
    sourceId: 'defeated-enemy',
    target,
  }).combatant
}

test('an already generated projectile survives its source and can change settlement to player defeat', () => {
  const baseState = createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'player',
        positionX: 40,
        stats: {
          health: 10,
          attacksPerSecond: Number.EPSILON,
          movementSpeed: Number.EPSILON,
        },
      })],
      [createCombatantSetup({
        instanceId: 'defeated-source',
        teamId: 'enemy',
        positionX: 45,
      })],
    ),
    BATTLE_CONFIG,
  )
  const stateWithGeneratedProjectile = {
    ...baseState,
    combatants: baseState.combatants.map((combatant) =>
      combatant.instanceId === 'defeated-source'
        ? {
            ...combatant,
            currentHealth: 0,
            isAlive: false,
          }
        : combatant
    ),
    projectiles: [{
      id: 'existing-projectile',
      sourceId: 'defeated-source',
      sourceTeamId: 'enemy' as const,
      targetId: 'player',
      positionX: 45,
      direction: -1 as const,
      speed: 100,
      collisionWidth: 2,
      maximumDistance: 100,
      maximumLifetimeSeconds: 2,
      travelledDistance: 0,
      elapsedSeconds: 0,
      interception: 'first_valid_unit' as const,
      payload: {
        type: 'basic_attack_damage' as const,
        actionId: 'existing-projectile-action',
        rawDamage: 10_000,
      },
    }],
  }
  let state: BattleState = stateWithGeneratedProjectile
  const events = []

  for (
    let step = 0;
    step < 100 && state.phase !== 'finished';
    step += 1
  ) {
    const result = advanceBattleStep(state, BATTLE_CONFIG)

    state = result.state
    events.push(...result.events)
  }

  assert.equal(state.phase, 'finished')
  assert.equal(state.outcome, 'player_defeat')
  assert.ok(
    events.some(({ type }) => type === 'projectile_hit'),
  )
})

test('settlement stops new actions and finishes when independent effects are gone', () => {
  const baseState = createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'survivor',
        stats: {
          attacksPerSecond: 100,
        },
      })],
      [createCombatantSetup({
        instanceId: 'defeated-enemy',
        teamId: 'enemy',
      })],
    ),
    BATTLE_CONFIG,
  )
  const settlingState = {
    ...baseState,
    phase: 'settling' as const,
    combatants: baseState.combatants.map((combatant) =>
      combatant.instanceId === 'defeated-enemy'
        ? {
            ...combatant,
            currentHealth: 0,
            isAlive: false,
          }
        : {
            ...combatant,
            basicAttackProgress: 1,
            activeSkillProgress: 1,
          }
    ),
  }
  const result = advanceBattleStep(settlingState, BATTLE_CONFIG)

  assert.equal(result.state.phase, 'finished')
  assert.equal(result.state.outcome, 'player_victory')
  assert.equal(
    result.events.some(
      ({ type }) =>
        type === 'basic_attack'
        || type === 'active_skill_started',
    ),
    false,
  )
})

test('settlement advances existing controls without accumulating new actions', () => {
  const baseState = createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'controlled-survivor',
      })],
      [createCombatantSetup({
        instanceId: 'defeated-enemy',
        teamId: 'enemy',
      })],
    ),
    BATTLE_CONFIG,
  )
  const controlDuration =
    BATTLE_CONFIG.fixedStepSeconds * 2
  const settlingState = {
    ...baseState,
    phase: 'settling' as const,
    combatants: baseState.combatants.map((combatant) =>
      combatant.instanceId === 'defeated-enemy'
        ? {
            ...combatant,
            currentHealth: 0,
            isAlive: false,
          }
        : applySettlementStun({
            ...combatant,
            basicAttackProgress: 0.5,
            activeSkillProgress: 0.5,
          }, controlDuration)
    ),
  }
  const survivorBefore = settlingState.combatants.find(
    ({ instanceId }) =>
      instanceId === 'controlled-survivor',
  )
  const result = advanceBattleStep(settlingState, BATTLE_CONFIG)
  const survivorAfter = result.state.combatants.find(
    ({ instanceId }) =>
      instanceId === 'controlled-survivor',
  )

  assert.ok(survivorBefore)
  assert.ok(survivorAfter)
  assert.equal(result.state.phase, 'settling')
  assert.equal(
    survivorAfter.basicAttackProgress,
    survivorBefore.basicAttackProgress,
  )
  assert.equal(
    survivorAfter.activeSkillProgress,
    survivorBefore.activeSkillProgress,
  )
  assert.equal(
    survivorAfter.statuses[0]?.remainingSeconds,
    controlDuration - BATTLE_CONFIG.fixedStepSeconds,
  )
})

test('settlement limit clears every unfinished independent effect', () => {
  const baseState = createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'survivor',
        positionX: BATTLE_CONFIG.playerDeploymentMinimumX,
      })],
      [createCombatantSetup({
        instanceId: 'defeated-enemy',
        teamId: 'enemy',
        positionX: BATTLE_CONFIG.enemyDeploymentMaximumX,
      })],
    ),
    BATTLE_CONFIG,
  )
  const effectDuration =
    BATTLE_CONFIG.settlementMaximumSeconds * 2
  const settlingState = {
    ...baseState,
    phase: 'settling' as const,
    settlementElapsedSeconds:
      BATTLE_CONFIG.settlementMaximumSeconds
      - BATTLE_CONFIG.fixedStepSeconds,
    combatants: baseState.combatants.map((combatant) =>
      combatant.instanceId === 'defeated-enemy'
        ? {
            ...combatant,
            currentHealth: 0,
            isAlive: false,
          }
        : applySettlementStun(combatant, effectDuration)
    ),
    projectiles: [{
      id: 'long-projectile',
      sourceId: 'defeated-enemy',
      sourceTeamId: 'enemy' as const,
      targetId: 'survivor',
      positionX: BATTLE_CONFIG.enemyDeploymentMaximumX,
      direction: 1 as const,
      speed: Number.EPSILON,
      collisionWidth: Number.EPSILON,
      maximumDistance:
        BATTLE_CONFIG.battlefieldMaximumX
        - BATTLE_CONFIG.battlefieldMinimumX,
      maximumLifetimeSeconds: effectDuration,
      travelledDistance: 0,
      elapsedSeconds: 0,
      interception: 'first_valid_unit' as const,
      payload: {
        type: 'basic_attack_damage' as const,
        actionId: 'long-projectile-action',
        rawDamage: BATTLE_CONFIG.minimumDamage,
      },
    }],
  }
  const result = advanceBattleStep(settlingState, BATTLE_CONFIG)

  assert.equal(result.state.phase, 'finished')
  assert.equal(result.state.outcome, 'player_victory')
  assert.deepEqual(result.state.projectiles, [])
  assert.ok(
    result.state.combatants.every(
      ({ statuses }) => statuses.length === 0,
    ),
  )
})

test('simultaneous team defeat resolves as player defeat', () => {
  const baseState = createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'player',
        positionX: BATTLE_CONFIG.playerDeploymentMaximumX,
      })],
      [createCombatantSetup({
        instanceId: 'enemy',
        teamId: 'enemy',
        positionX:
          BATTLE_CONFIG.playerDeploymentMaximumX
          + BATTLE_CONFIG.defaultPlayerUnitWidth,
      })],
    ),
    BATTLE_CONFIG,
  )
  const lethalState = {
    ...baseState,
    combatants: baseState.combatants.map((combatant) => ({
      ...combatant,
      currentHealth: BATTLE_CONFIG.minimumDamage,
      basicAttackProgress: 1,
    })),
  }
  const result = advanceBattleStep(lethalState, BATTLE_CONFIG)

  assert.equal(result.state.phase, 'finished')
  assert.equal(result.state.outcome, 'player_defeat')
  assert.ok(
    result.state.combatants.every(
      ({ isAlive }) => !isAlive,
    ),
  )
})

test('death immediately cancels an unresolved action while its team keeps fighting', () => {
  const baseState = createBattleState(
    createBattleSetup(
      [
        createCombatantSetup({
          instanceId: 'doomed-caster',
          positionX: BATTLE_CONFIG.playerDeploymentMaximumX,
          stats: {
            health: BATTLE_CONFIG.minimumDamage,
          },
        }),
        createCombatantSetup({
          instanceId: 'living-ally',
        }),
      ],
      [createCombatantSetup({
        instanceId: 'enemy',
        teamId: 'enemy',
      })],
    ),
    BATTLE_CONFIG,
  )
  const unresolvedActionState = {
    ...baseState,
    combatants: baseState.combatants.map((combatant) =>
      combatant.instanceId === 'doomed-caster'
        ? {
            ...combatant,
            currentAction: {
              type: 'active_skill' as const,
              skillId: combatant.activeSkillId,
              targetId: 'enemy',
              remainingSeconds:
                BATTLE_CONFIG.fixedStepSeconds * 2,
            },
          }
        : combatant
    ),
    projectiles: [{
      id: 'lethal-projectile',
      sourceId: 'enemy',
      sourceTeamId: 'enemy' as const,
      targetId: 'doomed-caster',
      positionX:
        BATTLE_CONFIG.playerDeploymentMaximumX
        + BATTLE_CONFIG.defaultPlayerUnitWidth,
      direction: -1 as const,
      speed:
        BATTLE_CONFIG.defaultPlayerUnitWidth
        / BATTLE_CONFIG.fixedStepSeconds,
      collisionWidth: BATTLE_CONFIG.defaultPlayerUnitWidth,
      maximumDistance:
        BATTLE_CONFIG.battlefieldMaximumX
        - BATTLE_CONFIG.battlefieldMinimumX,
      maximumLifetimeSeconds:
        BATTLE_CONFIG.settlementMaximumSeconds,
      travelledDistance: 0,
      elapsedSeconds: 0,
      interception: 'first_valid_unit' as const,
      payload: {
        type: 'basic_attack_damage' as const,
        actionId: 'unresolved-projectile-action',
        rawDamage: BATTLE_CONFIG.defenseScale * 100,
      },
    }],
  }
  const result = advanceBattleStep(
    unresolvedActionState,
    BATTLE_CONFIG,
  )
  const defeatedCaster = result.state.combatants.find(
    ({ instanceId }) => instanceId === 'doomed-caster',
  )

  assert.ok(defeatedCaster)
  assert.equal(defeatedCaster.isAlive, false)
  assert.equal(defeatedCaster.currentAction, null)
  assert.equal(result.state.phase, 'fighting')
  assert.equal(
    result.events.some(
      ({ type }) => type === 'combatant_defeated',
    ),
    true,
  )
})
