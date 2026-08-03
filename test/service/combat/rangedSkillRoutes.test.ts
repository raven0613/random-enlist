import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  ActiveSkillBranch,
  ActiveSkillId,
  ResolvedActiveSkillConfig,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import type {
  BattleProjectile,
  CombatantState,
} from '../../../src/service/combat/battle/combatTypes.ts'
import {
  resolveProjectileImpact,
} from '../../../src/service/combat/battle/resolveProjectileImpact.ts'
import {
  executeSkillEffects,
} from '../../../src/service/combat/skills/executeSkillEffects.ts'
import {
  resolveActiveSkillConfig,
} from '../../../src/service/combat/skills/resolveActiveSkillConfig.ts'
import {
  applyStatus,
} from '../../../src/service/combat/statuses/applyStatus.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

const ROUTE_SKILLS = [
  'gale_arrow',
  'arc_cannon',
  'explosive_fireball',
] as const satisfies readonly ActiveSkillId[]

function createRangedState(
  skillId: ActiveSkillId,
  branch: ActiveSkillBranch,
) {
  return createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'caster',
        activeSkillId: skillId,
        activeSkillLevel: 8,
        activeSkillBranch: branch,
        positionX: 30,
        stats: {
          attack: 100,
          defense: 0,
        },
      })],
      [
        createCombatantSetup({
          instanceId: 'enemy-center',
          teamId: 'enemy',
          positionX: 40,
          stats: {
            health: 3_000,
            defense: 0,
          },
        }),
        createCombatantSetup({
          instanceId: 'enemy-near-1',
          teamId: 'enemy',
          positionX: 43,
          stats: {
            health: 3_000,
            defense: 0,
          },
        }),
        createCombatantSetup({
          instanceId: 'enemy-near-2',
          teamId: 'enemy',
          positionX: 46,
          stats: {
            health: 3_000,
            defense: 0,
          },
        }),
        createCombatantSetup({
          instanceId: 'enemy-near-3',
          teamId: 'enemy',
          positionX: 49,
          stats: {
            health: 3_000,
            defense: 0,
          },
        }),
        createCombatantSetup({
          instanceId: 'enemy-far',
          teamId: 'enemy',
          positionX: 70,
          stats: {
            health: 3_000,
            defense: 0,
          },
        }),
      ],
    ),
    BATTLE_CONFIG,
  )
}

function getCombatant(
  combatants: readonly CombatantState[],
  instanceId: string,
): CombatantState {
  const combatant = combatants.find(
    (candidate) => candidate.instanceId === instanceId,
  )

  assert.ok(combatant)
  return combatant
}

function executeInstantRoute(
  skillId: ActiveSkillId,
  branch: ActiveSkillBranch,
  combatants = createRangedState(skillId, branch).combatants,
  selectedTargetId = 'enemy-center',
) {
  const caster = getCombatant(combatants, 'caster')

  return executeSkillEffects({
    actionId: 'ranged-action',
    battleConfig: BATTLE_CONFIG,
    battleId: 'ranged-routes',
    castId: 'ranged-cast',
    combatants,
    deliveryDirection: null,
    hitTargetIds: [],
    nextEffectSequence: 1,
    resolvedSkill: caster.resolvedActiveSkill,
    selectedTargetId,
    simulationTimeSeconds: 1,
    sourceAttackPower: caster.stats.attack,
    sourceDefensePower: caster.stats.defense,
    sourceHealingPower: caster.stats.attack,
    sourceId: caster.instanceId,
    trigger: 'cast_complete',
  })
}

function getTailwindDefinition(
  skill: ResolvedActiveSkillConfig,
) {
  const effect = skill.effects.find(
    (candidate) =>
      candidate.type === 'apply_status'
      && candidate.status.statusId === 'tailwind',
  )

  assert.ok(effect)
  assert.equal(effect.type, 'apply_status')
  return effect.status
}

function addTailwindStacks(
  caster: CombatantState,
  skill: ResolvedActiveSkillConfig,
  stacks: number,
): CombatantState {
  let combatant = caster

  for (let index = 0; index < stacks; index += 1) {
    combatant = applyStatus({
      definition: getTailwindDefinition(skill),
      instanceId: `tailwind:${index}`,
      sourceAttackPower: caster.stats.attack,
      sourceId: caster.instanceId,
      target: combatant,
    }).combatant
  }

  return combatant
}

function createSkillProjectile(
  caster: CombatantState,
  targetId: string,
): BattleProjectile {
  const skill = caster.resolvedActiveSkill

  assert.equal(skill.delivery.type, 'projectile')

  if (skill.delivery.type !== 'projectile') {
    throw new Error('Expected projectile delivery')
  }

  return {
    id: 'ranged-projectile',
    sourceId: caster.instanceId,
    sourceTeamId: caster.teamId,
    targetId,
    positionX: caster.positionX,
    direction: 1,
    speed: skill.delivery.speed,
    collisionWidth: skill.delivery.collisionWidth,
    maximumDistance: skill.delivery.maximumDistance,
    maximumLifetimeSeconds:
      skill.delivery.maximumLifetimeSeconds,
    travelledDistance: 0,
    elapsedSeconds: 0,
    interception: skill.delivery.interception,
    payload: {
      type: 'active_skill',
      actionId: 'ranged-action',
      castId: 'ranged-cast',
      resolvedSkill: skill,
      selectedTargetId: targetId,
      simulationTimeSeconds: 1,
      sourceAttackAttribute: caster.stats.attack,
      sourceAttackPower: caster.stats.attack,
      sourceDefensePower: caster.stats.defense,
      sourceHealingPower: caster.stats.attack,
      sourceStatusStacks: Object.fromEntries(
        caster.statuses.map((status) => [
          status.statusId,
          status.stacks,
        ]),
      ),
      projectileStage: 'main',
    },
  }
}

function resolveImpact(
  skillId: 'gale_arrow' | 'explosive_fireball',
  branch: ActiveSkillBranch,
  withTailwind = false,
) {
  const state = createRangedState(skillId, branch)
  const baseCaster = getCombatant(state.combatants, 'caster')
  const caster = withTailwind
    ? addTailwindStacks(
        baseCaster,
        baseCaster.resolvedActiveSkill,
        3,
      )
    : baseCaster
  const combatants = state.combatants.map((combatant) =>
    combatant.instanceId === caster.instanceId
      ? caster
      : combatant
  )

  return resolveProjectileImpact({
    battleConfig: BATTLE_CONFIG,
    battleId: 'ranged-routes',
    combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    impactTargetId: 'enemy-center',
    nextEffectSequence: 1,
    projectile: createSkillProjectile(
      caster,
      'enemy-center',
    ),
    simulationTimeSeconds: 1,
  })
}

test('all ranged route definitions resolve to three distinct level-eight behaviors', () => {
  for (const skillId of ROUTE_SKILLS) {
    const signatures = (['A', 'B', 'C'] as const).map(
      (branch) => {
        const skill = resolveActiveSkillConfig({
          branch,
          level: 8,
          skillId,
        })

        return JSON.stringify({
          castSeconds: skill.castSeconds,
          cooldownSeconds: skill.cooldownSeconds,
          effects: skill.effects,
        })
      },
    )

    assert.equal(new Set(signatures).size, 3)
  }
})

test('arc cannon routes respectively extend the chain, focus isolated damage, and control every hit', () => {
  const chain = executeInstantRoute('arc_cannon', 'A')
  const isolatedState = createRangedState(
    'arc_cannon',
    'B',
  )
  const isolated = executeInstantRoute(
    'arc_cannon',
    'B',
    isolatedState.combatants.filter(
      ({ instanceId }) =>
        instanceId === 'caster'
        || instanceId === 'enemy-center',
    ),
  )
  const control = executeInstantRoute('arc_cannon', 'C')

  assert.equal(
    chain.context.hitTargetIds.length,
    5,
  )
  assert.ok(
    getCombatant(isolated.combatants, 'enemy-center')
      .currentHealth
      < getCombatant(chain.combatants, 'enemy-center')
        .currentHealth,
  )
  const controlledTargets = control.context.hitTargetIds.map(
    (targetId) => getCombatant(control.combatants, targetId),
  )

  assert.ok(
    controlledTargets.every((combatant) =>
      combatant.statuses.some(
        ({ statusId }) => statusId === 'arc_paralysis',
      )
    ),
  )
  assert.ok(
    controlledTargets.at(-1)?.statuses.some(
      ({ statusId }) => statusId === 'stun',
    ),
  )
})

test('gale arrow routes respectively spawn follow-up arrows, maximize full-tailwind damage, and consume tailwind for control', () => {
  const rapid = resolveImpact('gale_arrow', 'A', true)
  const strong = resolveImpact('gale_arrow', 'B', true)
  const returning = resolveImpact('gale_arrow', 'C', true)

  assert.equal(rapid.spawnedProjectiles.length, 1)
  assert.ok(
    getCombatant(strong.combatants, 'enemy-center')
      .currentHealth
      < getCombatant(rapid.combatants, 'enemy-center')
        .currentHealth,
  )
  const controlled = getCombatant(
    returning.combatants,
    'enemy-center',
  )

  assert.ok(
    controlled.statuses.some(
      ({ statusId }) => statusId === 'gale_slow',
    ),
  )
  assert.ok(controlled.positionX > 40)
})

test('fireball routes respectively reward the blast center, create an area, and displace-control the blast group', () => {
  const core = resolveImpact('explosive_fireball', 'A')
  const embers = resolveImpact('explosive_fireball', 'B')
  const shock = resolveImpact('explosive_fireball', 'C')
  const getFinalDamage = (targetId: string) =>
    core.events.reduce(
      (total, event) =>
        event.type === 'damage'
        && event.targetId === targetId
          ? total + event.finalDamage
          : total,
      0,
    )
  const coreCenterDamage = getFinalDamage('enemy-center')
  const coreOuterDamage = getFinalDamage('enemy-far')

  assert.ok(coreCenterDamage > coreOuterDamage)
  assert.equal(embers.spawnedAreas.length, 1)
  assert.ok(
    getCombatant(shock.combatants, 'enemy-near-2')
      .positionX > 46,
  )
  assert.ok(
    getCombatant(shock.combatants, 'enemy-near-2')
      .statuses.some(
        ({ statusId }) => statusId === 'stun',
      ),
  )
})
