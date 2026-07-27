import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ACTIVE_SKILL_DEFINITIONS,
  ACTIVE_SKILLS,
} from '../../../src/configs/combat/activeSkills.ts'
import type {
  ActiveSkillBranch,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  applyDamage,
} from '../../../src/service/combat/battle/applyCombatDamage.ts'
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
  resolveActiveSkillConfig,
} from '../../../src/service/combat/skills/resolveActiveSkillConfig.ts'
import {
  advanceBattleStatuses,
} from '../../../src/service/combat/statuses/advanceBattleStatuses.ts'
import {
  executeStatusLifecycleTriggers,
} from '../../../src/service/combat/statuses/executeStatusLifecycleTriggers.ts'
import {
  getStatusAttributeMultiplier,
} from '../../../src/service/combat/statuses/statusQueries.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

function createPoisonState(branch: ActiveSkillBranch) {
  return createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'poisoner',
        activeSkillId: 'poison_knife',
        activeSkillLevel: 8,
        activeSkillBranch: branch,
        positionX: 30,
        stats: {
          attack: 100,
        },
      })],
      [
        createCombatantSetup({
          instanceId: 'poison-target',
          teamId: 'enemy',
          positionX: 40,
          stats: {
            health: 20_000,
            defense: 0,
          },
        }),
        createCombatantSetup({
          instanceId: 'nearby-enemy',
          teamId: 'enemy',
          positionX: 45,
          stats: {
            health: 20_000,
            defense: 0,
          },
        }),
        createCombatantSetup({
          instanceId: 'chain-enemy-2',
          teamId: 'enemy',
          positionX: 50,
          stats: {
            health: 20_000,
            defense: 0,
          },
        }),
        createCombatantSetup({
          instanceId: 'chain-enemy-3',
          teamId: 'enemy',
          positionX: 55,
          stats: {
            health: 20_000,
            defense: 0,
          },
        }),
        createCombatantSetup({
          instanceId: 'chain-enemy-4',
          teamId: 'enemy',
          positionX: 60,
          stats: {
            health: 20_000,
            defense: 0,
          },
        }),
        createCombatantSetup({
          instanceId: 'far-enemy',
          teamId: 'enemy',
          positionX: 95,
          stats: {
            health: 20_000,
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

function createPoisonProjectile(
  caster: CombatantState,
  sequence: number,
): BattleProjectile {
  const skill = caster.resolvedActiveSkill

  assert.equal(skill.delivery.type, 'projectile')
  if (skill.delivery.type !== 'projectile') {
    throw new Error('Expected poison knife projectile delivery')
  }

  return {
    id: `poison-knife:${sequence}`,
    sourceId: caster.instanceId,
    sourceTeamId: caster.teamId,
    targetId: 'poison-target',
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
      actionId: `poison-action:${sequence}`,
      castId: `poison-cast:${sequence}`,
      resolvedSkill: skill,
      selectedTargetId: 'poison-target',
      simulationTimeSeconds: sequence,
      sourceAttackAttribute: caster.stats.attack,
      sourceAttackPower: caster.stats.attack,
      sourceDefensePower: caster.stats.defense,
      sourceHealingPower: caster.stats.attack,
    },
  }
}

function applyPoisonHits(
  branch: ActiveSkillBranch,
  hitCount: number,
) {
  const state = createPoisonState(branch)
  let combatants = state.combatants
  let nextEffectSequence = 1

  for (let sequence = 1; sequence <= hitCount; sequence += 1) {
    const caster = getCombatant(combatants, 'poisoner')
    const result = resolveProjectileImpact({
      battleConfig: BATTLE_CONFIG,
      battleId: 'poison-routes',
      combatants,
      effectExecutionBudget:
        BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
      impactTargetId: 'poison-target',
      nextEffectSequence,
      projectile: createPoisonProjectile(caster, sequence),
      simulationTimeSeconds: sequence,
    })

    combatants = result.combatants
    nextEffectSequence = result.nextEffectSequence
  }

  return { combatants, nextEffectSequence }
}

function getStatusCount(
  combatant: CombatantState,
  statusId: string,
): number {
  return combatant.statuses.filter(
    (status) => status.statusId === statusId,
  ).length
}

test('the public pool contains the documented eight skills while legacy rally remains resolvable', () => {
  const publicSkillIds = new Set<string>(
    ACTIVE_SKILLS.map(({ id }) => id),
  )

  assert.equal(ACTIVE_SKILLS.length, 8)
  assert.ok(publicSkillIds.has('poison_knife'))
  assert.ok(!publicSkillIds.has('rallying_call'))
  assert.ok(
    ACTIVE_SKILL_DEFINITIONS.some(
      ({ id }) => id === 'rallying_call',
    ),
  )
  assert.equal(
    resolveActiveSkillConfig({
      branch: null,
      level: 1,
      skillId: 'rallying_call',
    }).id,
    'rallying_call',
  )
})

test('flowing poison stops after its configured transfer limit', () => {
  const initial = applyPoisonHits('C', 2)
  const resolvedSkill = getCombatant(
    initial.combatants,
    'poisoner',
  ).resolvedActiveSkill
  const transferEffect = resolvedSkill.effects.find(
    (effect) => effect.type === 'transfer_statuses',
  )

  assert.ok(transferEffect)

  const chainTargetIds = [
    'nearby-enemy',
    'chain-enemy-2',
    'chain-enemy-3',
    'chain-enemy-4',
  ]
  let combatants = initial.combatants
  let nextEffectSequence = initial.nextEffectSequence
  let defeatedTargetId = 'poison-target'

  for (
    let transferIndex = 0;
    transferIndex <= transferEffect.maximumTransfers;
    transferIndex += 1
  ) {
    const defeated = applyDamage(
      combatants,
      {
        actionId: `external-defeat:${transferIndex}`,
        sourceId: 'external-source',
        targetId: defeatedTargetId,
        kind: 'active_skill',
        rawDamage: Number.MAX_SAFE_INTEGER,
      },
      BATTLE_CONFIG,
    )
    const advanced = advanceBattleStatuses({
      battleConfig: BATTLE_CONFIG,
      combatants: defeated.combatants,
      elapsedSeconds: BATTLE_CONFIG.fixedStepSeconds,
    })
    const transferred = executeStatusLifecycleTriggers({
      battleConfig: BATTLE_CONFIG,
      battleId: 'poison-transfer-limit',
      combatants: advanced.combatants,
      effectExecutionBudget:
        BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
      nextEffectSequence,
      triggers: advanced.triggers,
    })
    const nextTargetId = chainTargetIds[transferIndex]

    assert.ok(nextTargetId)
    combatants = transferred.combatants
    nextEffectSequence = transferred.nextEffectSequence

    const transferredPoison = getCombatant(
      combatants,
      nextTargetId,
    ).statuses.filter(
      ({ statusId }) => statusId === 'knife_poison',
    )

    if (transferIndex < transferEffect.maximumTransfers) {
      assert.ok(
        transferredPoison.every(
          ({ transferCount }) =>
            transferCount === transferIndex + 1,
        ),
      )
      assert.ok(transferredPoison.length > 0)
    } else {
      assert.equal(transferredPoison.length, 0)
    }

    defeatedTargetId = nextTargetId
  }
})

test('poison knife resolves three distinct level-eight routes', () => {
  const signatures = (['A', 'B', 'C'] as const).map(
    (branch) => JSON.stringify(
      resolveActiveSkillConfig({
        branch,
        level: 8,
        skillId: 'poison_knife',
      }),
    ),
  )

  assert.equal(new Set(signatures).size, 3)
})

test('corrosive poison weakens defense and basic attacks while increasing team damage', () => {
  const result = applyPoisonHits('A', 4)
  const target = getCombatant(
    result.combatants,
    'poison-target',
  )

  assert.ok(
    getStatusAttributeMultiplier(
      target.statuses,
      'defense',
    ) < 1,
  )
  assert.ok(
    getStatusAttributeMultiplier(
      target.statuses,
      'basic_attack_damage_dealt',
    ) < 1,
  )
  assert.ok(
    getStatusAttributeMultiplier(
      target.statuses,
      'damage_taken',
    ) > 1,
  )
})

test('latent poison starts once at maximum stacks and consumes snapshot layers when its countdown expires', () => {
  const result = applyPoisonHits('B', 4)
  const targetBefore = getCombatant(
    result.combatants,
    'poison-target',
  )
  const countdown = targetBefore.statuses.find(
    ({ statusId }) => statusId === 'latent_poison_countdown',
  )
  const poisonLayer = targetBefore.statuses.find(
    ({ statusId }) => statusId === 'knife_poison',
  )

  assert.ok(countdown)
  assert.ok(poisonLayer)
  assert.equal(
    getStatusCount(targetBefore, 'knife_poison'),
    poisonLayer.maximumStacks,
  )

  const advanced = advanceBattleStatuses({
    battleConfig: BATTLE_CONFIG,
    combatants: result.combatants,
    elapsedSeconds: countdown.remainingSeconds,
  })
  const triggered = executeStatusLifecycleTriggers({
    battleConfig: BATTLE_CONFIG,
    battleId: 'poison-routes',
    combatants: advanced.combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    nextEffectSequence: result.nextEffectSequence,
    triggers: advanced.triggers,
  })
  const targetAfter = getCombatant(
    triggered.combatants,
    'poison-target',
  )

  assert.equal(
    getStatusCount(targetAfter, 'knife_poison'),
    0,
  )
  assert.ok(
    targetAfter.currentHealth
    < getCombatant(
      advanced.combatants,
      'poison-target',
    ).currentHealth,
  )
})

test('latent poison settles early at reduced value when its target is defeated', () => {
  const result = applyPoisonHits('B', 4)
  const poisoned = getCombatant(
    result.combatants,
    'poison-target',
  )
  const defeated = applyDamage(
    result.combatants,
    {
      actionId: 'external-latent-poison-defeat',
      sourceId: 'external-source',
      targetId: poisoned.instanceId,
      kind: 'active_skill',
      rawDamage: Number.MAX_SAFE_INTEGER,
    },
    BATTLE_CONFIG,
  )
  const advanced = advanceBattleStatuses({
    battleConfig: BATTLE_CONFIG,
    combatants: defeated.combatants,
    elapsedSeconds: BATTLE_CONFIG.fixedStepSeconds,
  })
  const settled = executeStatusLifecycleTriggers({
    battleConfig: BATTLE_CONFIG,
    battleId: 'poison-routes',
    combatants: advanced.combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    nextEffectSequence: result.nextEffectSequence,
    triggers: advanced.triggers,
  })
  const target = getCombatant(
    settled.combatants,
    'poison-target',
  )

  assert.equal(getStatusCount(target, 'knife_poison'), 0)
  assert.ok(
    settled.events.some(
      (event) =>
        event.type === 'damage'
        && event.targetId === target.instanceId
        && event.damage > 0,
    ),
  )
})

test('flowing poison transfers preserved layers to the nearest enemy after defeat', () => {
  const result = applyPoisonHits('C', 2)
  const poisoned = getCombatant(
    result.combatants,
    'poison-target',
  )
  const poisonSnapshots = poisoned.statuses
    .filter(({ statusId }) => statusId === 'knife_poison')
    .map(({ snapshot }) => snapshot.sourceAttackPower)
  const defeated = applyDamage(
    result.combatants,
    {
      actionId: 'external-flowing-poison-defeat',
      sourceId: 'external-source',
      targetId: poisoned.instanceId,
      kind: 'active_skill',
      rawDamage: Number.MAX_SAFE_INTEGER,
    },
    BATTLE_CONFIG,
  )
  const advanced = advanceBattleStatuses({
    battleConfig: BATTLE_CONFIG,
    combatants: defeated.combatants,
    elapsedSeconds: BATTLE_CONFIG.fixedStepSeconds,
  })
  const transferred = executeStatusLifecycleTriggers({
    battleConfig: BATTLE_CONFIG,
    battleId: 'poison-routes',
    combatants: advanced.combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    nextEffectSequence: result.nextEffectSequence,
    triggers: advanced.triggers,
  })
  const nearby = getCombatant(
    transferred.combatants,
    'nearby-enemy',
  )
  const transferredPoison = nearby.statuses.filter(
    ({ statusId }) => statusId === 'knife_poison',
  )

  assert.deepEqual(
    transferredPoison.map(
      ({ snapshot }) => snapshot.sourceAttackPower,
    ),
    poisonSnapshots,
  )
  assert.ok(
    transferredPoison.every(
      ({ transferCount }) => transferCount === 1,
    ),
  )
  assert.equal(
    getStatusCount(
      getCombatant(transferred.combatants, 'far-enemy'),
      'knife_poison',
    ),
    0,
  )
})
