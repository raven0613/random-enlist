import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import type {
  StatusDefinition,
} from '../../../src/configs/combat/statuses.ts'
import {
  applyDamageWithPassiveEffects,
} from '../../../src/service/combat/passives/applyDamageWithPassiveEffects.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import {
  selectActiveSkillTarget,
} from '../../../src/service/combat/battle/selectActiveSkillTarget.ts'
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
  getNegativeStatusCategories,
} from '../../../src/service/combat/statuses/statusCategories.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

function createTeamworkState() {
  return createBattleState(
    createBattleSetup(
      [
        createCombatantSetup({
          activeSkillId: 'tactical_mark',
          instanceId: 'marker',
          positionX: 20,
          stats: {
            attack: 100,
            defense: 0,
            health: 500,
          },
        }),
        createCombatantSetup({
          instanceId: 'ally-a',
          positionX: 21,
          stats: {
            attack: 10,
            defense: 0,
          },
        }),
        createCombatantSetup({
          instanceId: 'ally-b',
          positionX: 22,
          stats: {
            attack: 10,
            defense: 0,
          },
        }),
      ],
      [createCombatantSetup({
        instanceId: 'target',
        positionX: 30,
        stats: {
          health: 1000,
          defense: 0,
        },
        teamId: 'enemy',
      })],
    ),
    BATTLE_CONFIG,
  )
}

test('tactical mark lets each distinct ally consume one charge without recursion', () => {
  const state = createTeamworkState()
  const skill = resolveActiveSkillConfig({
    branch: null,
    level: 1,
    skillId: 'tactical_mark',
  })
  const marked = executeSkillEffects({
    actionId: 'mark:1',
    battleConfig: BATTLE_CONFIG,
    battleId: state.encounterId,
    castId: 'cast:1',
    combatants: state.combatants,
    deliveryDirection: 1,
    hitTargetIds: ['target'],
    nextEffectSequence: state.nextEffectSequence,
    projectileStage: 'main',
    resolvedSkill: skill,
    selectedTargetId: 'target',
    simulationTimeSeconds: 1,
    sourceAttackAttribute: 100,
    sourceAttackPower: 100,
    sourceId: 'marker',
    trigger: 'projectile_hit',
  })
  const first = applyDamageWithPassiveEffects({
    battleConfig: BATTLE_CONFIG,
    battleId: state.encounterId,
    combatants: marked.combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    nextEffectSequence: marked.nextEffectSequence,
    request: {
      actionId: 'basic:a:1',
      damageSource: {
        type: 'basic_attack',
        basicAttackId: 'slash',
      },
      kind: 'basic_attack',
      rawDamage: 10,
      sourceId: 'ally-a',
      targetId: 'target',
    },
  })
  const repeated = applyDamageWithPassiveEffects({
    battleConfig: BATTLE_CONFIG,
    battleId: state.encounterId,
    combatants: first.combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    nextEffectSequence: first.nextEffectSequence,
    request: {
      actionId: 'basic:a:2',
      damageSource: {
        type: 'basic_attack',
        basicAttackId: 'slash',
      },
      kind: 'basic_attack',
      rawDamage: 10,
      sourceId: 'ally-a',
      targetId: 'target',
    },
  })
  const secondAlly = applyDamageWithPassiveEffects({
    battleConfig: BATTLE_CONFIG,
    battleId: state.encounterId,
    combatants: repeated.combatants,
    effectExecutionBudget:
      BATTLE_CONFIG.maximumSkillEffectExecutionsPerStep,
    nextEffectSequence: repeated.nextEffectSequence,
    request: {
      actionId: 'basic:b:1',
      damageSource: {
        type: 'basic_attack',
        basicAttackId: 'slash',
      },
      kind: 'basic_attack',
      rawDamage: 10,
      sourceId: 'ally-b',
      targetId: 'target',
    },
  })
  const target = secondAlly.combatants.find(
    ({ instanceId }) => instanceId === 'target',
  )
  const mark = target?.statuses.find(
    ({ payload }) => payload.type === 'cooperative_mark',
  )
  const initialMark = marked.combatants
    .find(({ instanceId }) => instanceId === 'target')
    ?.statuses.find(
      ({ payload }) => payload.type === 'cooperative_mark',
    )
  assert.equal(initialMark?.payload.type, 'cooperative_mark')
  if (initialMark?.payload.type !== 'cooperative_mark') {
    return
  }
  const firstDamageEvents = first.events.flatMap(
    (event) => event.type === 'damage' ? [event] : [],
  )

  assert.equal(firstDamageEvents.length, 2)
  assert.equal(
    repeated.events.filter(({ type }) => type === 'damage').length,
    1,
  )
  assert.equal(
    secondAlly.events.filter(({ type }) => type === 'damage').length,
    2,
  )
  assert.equal(
    firstDamageEvents[1]?.rawDamage,
    initialMark.snapshot.sourceAttackPower
      * initialMark.payload.damageMultiplierPerCharge,
  )
  assert.equal(mark?.stacks, initialMark.stacks - 2)
  assert.deepEqual(mark?.consumedByIds, ['ally-a', 'ally-b'])
})

function addStatus(
  combatants: ReturnType<typeof createTeamworkState>['combatants'],
  targetId: string,
  sourceId: string,
  definition: StatusDefinition,
  instanceId: string,
) {
  const target = combatants.find(
    ({ instanceId: candidateId }) => candidateId === targetId,
  )
  assert.ok(target)
  const applied = applyStatus({
    definition,
    instanceId,
    sourceAttackPower: 100,
    sourceId,
    target,
  })

  return combatants.map((combatant) =>
    combatant.instanceId === targetId
      ? applied.combatant
      : combatant
  )
}

const DAMAGE_OVER_TIME = {
  statusId: 'test_burn',
  tags: ['damage_over_time', 'debuff'],
  durationSeconds: 5,
  maximumStacks: 1,
  stackingGroup: 'test_burn',
  stackingScope: 'per_source_target',
  stackingPolicy: 'independent',
  sourceDeathPolicy: 'persist',
  payload: {
    type: 'periodic_damage',
    intervalSeconds: 1,
    damageMultiplierPerTick: 0.1,
  },
} as const satisfies StatusDefinition

const DEFENSE_DEBUFF = {
  statusId: 'test_defense_down',
  tags: ['debuff'],
  durationSeconds: 4,
  maximumStacks: 1,
  stackingGroup: 'test_defense_down',
  stackingScope: 'per_source_target',
  stackingPolicy: 'independent',
  sourceDeathPolicy: 'persist',
  payload: {
    type: 'attribute_modifier',
    attribute: 'defense',
    layer: 'test',
    operation: 'additive',
    ratio: -0.1,
  },
} as const satisfies StatusDefinition

const SECOND_DEFENSE_DEBUFF = {
  ...DEFENSE_DEBUFF,
  statusId: 'test_second_defense_down',
  stackingGroup: 'test_second_defense_down',
} as const satisfies StatusDefinition

test('abnormal resonance counts distinct categories and extends the shortest eligible status', () => {
  const base = createTeamworkState()
  let combatants = addStatus(
    base.combatants,
    'target',
    'ally-a',
    DAMAGE_OVER_TIME,
    'status:burn',
  )
  combatants = addStatus(
    combatants,
    'target',
    'ally-a',
    DEFENSE_DEBUFF,
    'status:defense',
  )
  combatants = addStatus(
    combatants,
    'target',
    'ally-b',
    SECOND_DEFENSE_DEBUFF,
    'status:second-defense',
  ).map((combatant) =>
    combatant.instanceId === 'target'
      ? {
          ...combatant,
          statuses: combatant.statuses.map((status) =>
            status.id === 'status:defense'
              ? {
                  ...status,
                  remainingSeconds: 1,
                }
              : status
          ),
        }
      : combatant
  )
  const skill = resolveActiveSkillConfig({
    branch: null,
    level: 4,
    skillId: 'abnormal_resonance',
  })
  const damageEffect = skill.effects.find(
    ({ effectId }) => effectId === 'resonance_damage',
  )
  const extensionEffect = skill.effects.find(
    ({ effectId }) => effectId === 'resonance_extension',
  )
  assert.equal(damageEffect?.type, 'damage')
  assert.equal(
    extensionEffect?.type,
    'extend_status_durations',
  )
  const result = executeSkillEffects({
    actionId: 'resonance:1',
    battleConfig: BATTLE_CONFIG,
    battleId: base.encounterId,
    castId: 'cast:resonance',
    combatants,
    deliveryDirection: null,
    hitTargetIds: [],
    nextEffectSequence: base.nextEffectSequence,
    resolvedSkill: skill,
    selectedTargetId: 'target',
    simulationTimeSeconds: 1,
    sourceAttackPower: 100,
    sourceId: 'marker',
    trigger: 'cast_complete',
  })
  const target = result.combatants.find(
    ({ instanceId }) => instanceId === 'target',
  )

  if (
    damageEffect?.type !== 'damage'
    || extensionEffect?.type !== 'extend_status_durations'
  ) {
    return
  }
  const categoryScaling = damageEffect.scalings?.find(
    ({ type }) => type === 'target_status_categories',
  )
  assert.equal(
    categoryScaling?.type,
    'target_status_categories',
  )
  if (categoryScaling?.type !== 'target_status_categories') {
    return
  }
  const targetBefore = combatants.find(
    ({ instanceId }) => instanceId === 'target',
  )
  assert.ok(targetBefore)
  const categoryCount = Math.min(
    getNegativeStatusCategories(targetBefore.statuses).size,
    categoryScaling.maximumCategories,
  )
  const expectedDamage = Math.round(
    100 * (
      damageEffect.damageMultiplier
      + categoryCount
        * categoryScaling.multiplierPerCategory
    ),
  )
  assert.equal(
    target?.currentHealth,
    targetBefore.currentHealth - expectedDamage,
  )
  assert.equal(
    target?.statuses.find(
      ({ id }) => id === 'status:defense',
    )?.remainingSeconds,
    Math.min(
      1 + extensionEffect.seconds,
      DEFENSE_DEBUFF.durationSeconds,
    ),
  )
  assert.equal(
    target?.statuses.find(
      ({ id }) => id === 'status:second-defense',
    )?.remainingSeconds,
    4,
  )
})

test('abnormal resonance target selection maximizes predicted total multiplier', () => {
  const base = createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        activeSkillId: 'abnormal_resonance',
        instanceId: 'caster',
        positionX: 20,
      })],
      [
        createCombatantSetup({
          instanceId: 'cluster-a',
          positionX: 40,
          teamId: 'enemy',
        }),
        createCombatantSetup({
          instanceId: 'cluster-b',
          positionX: 60,
          teamId: 'enemy',
        }),
        createCombatantSetup({
          instanceId: 'status-target',
          positionX: 75,
          teamId: 'enemy',
        }),
      ],
    ),
    BATTLE_CONFIG,
  )
  let combatants = addStatus(
    base.combatants,
    'status-target',
    'caster',
    DAMAGE_OVER_TIME,
    'status:target-burn',
  )
  combatants = addStatus(
    combatants,
    'status-target',
    'caster',
    DEFENSE_DEBUFF,
    'status:target-defense',
  )
  const caster = combatants.find(
    ({ instanceId }) => instanceId === 'caster',
  )
  assert.ok(caster)
  const selected = selectActiveSkillTarget(
    caster,
    combatants,
    caster.resolvedActiveSkill,
    BATTLE_CONFIG,
  )

  assert.equal(selected?.instanceId, 'status-target')
})
