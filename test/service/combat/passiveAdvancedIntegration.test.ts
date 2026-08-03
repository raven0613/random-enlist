import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  resolveCompletedActiveSkills,
} from '../../../src/service/combat/battle/advanceActiveSkills.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import {
  resolveBasicAttacks,
} from '../../../src/service/combat/battle/resolveBasicAttacks.ts'
import {
  resolvePassiveAbilityConfig,
} from '../../../src/service/combat/passives/resolvePassiveAbilityConfig.ts'
import {
  resolveActiveSkillConfig,
} from '../../../src/service/combat/skills/resolveActiveSkillConfig.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

function getVictoryProgressRatio(): number {
  const progressAction = resolvePassiveAbilityConfig({
    level: 3,
    passiveAbilityId: 'victory_pursuit',
  }).effects.flatMap((effect) =>
    effect.type === 'reaction'
      ? effect.actions.filter(
          ({ type }) =>
            type === 'grant_active_skill_progress',
        )
      : []
  )[0]
  assert.equal(
    progressAction?.type,
    'grant_active_skill_progress',
  )

  return progressAction?.type === 'grant_active_skill_progress'
    ? progressAction.ratio
    : 0
}

function getWhirlwindSurvivalHealth(attack: number): number {
  const skill = resolveActiveSkillConfig({
    branch: null,
    level: 4,
    skillId: 'whirlwind_slash',
  })
  const damage = skill.effects.find(
    ({ effectId }) => effectId === 'whirlwind_damage',
  )

  assert.equal(damage?.type, 'damage')
  if (damage?.type !== 'damage') {
    throw new Error('Missing whirlwind damage effect')
  }

  return damage.damageMultiplier * attack / 0.75
}

test('victory pursuit gains progress once from a multi-defeat active skill', () => {
  const progressRatio = getVictoryProgressRatio()
  const state = createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        activeSkillId: 'whirlwind_slash',
        activeSkillLevel: 4,
        instanceId: 'victor',
        passiveAbilities: [{
          id: 'victory_pursuit',
          level: 3,
        }],
        positionX: 50,
        stats: { attack: 100 },
      })],
      [
        createCombatantSetup({
          instanceId: 'enemy-a',
          positionX: 52,
          stats: { health: 100, defense: 0 },
          teamId: 'enemy',
        }),
        createCombatantSetup({
          instanceId: 'enemy-b',
          positionX: 56,
          stats: { health: 100, defense: 0 },
          teamId: 'enemy',
        }),
      ],
    ),
    BATTLE_CONFIG,
  )
  const victor = state.combatants[0]
  const firstEnemy = state.combatants[1]
  assert.ok(victor)
  assert.ok(firstEnemy)
  const resolved = resolveCompletedActiveSkills(
    state.combatants.map((combatant) =>
      combatant.instanceId === victor.instanceId
        ? {
            ...combatant,
            currentAction: {
              type: 'active_skill',
              skillId: combatant.activeSkillId,
              targetId: firstEnemy.instanceId,
              remainingSeconds: 0,
            },
          }
        : combatant
    ),
    [],
    state.nextEffectSequence,
    BATTLE_CONFIG,
    state.encounterId,
    0,
  )
  const victorAfter = resolved.combatants.find(
    ({ instanceId }) => instanceId === victor.instanceId,
  )
  assert.ok(victorAfter)
  assert.equal(
    victorAfter.activeSkillProgress,
    progressRatio,
  )
})

test('victory pursuit credits only the lethal simultaneous melee hit', () => {
  const progressRatio = getVictoryProgressRatio()
  const state = createBattleState(
    createBattleSetup(
      [
        createCombatantSetup({
          instanceId: 'attacker-a',
          passiveAbilities: [{
            id: 'victory_pursuit',
            level: 3,
          }],
          positionX: 50,
          stats: { attack: 10 },
        }),
        createCombatantSetup({
          instanceId: 'attacker-b',
          passiveAbilities: [{
            id: 'victory_pursuit',
            level: 3,
          }],
          positionX: 51,
          stats: { attack: 10 },
        }),
      ],
      [createCombatantSetup({
        instanceId: 'enemy',
        positionX: 52,
        stats: { defense: 0, health: 15 },
        teamId: 'enemy',
      })],
    ),
    BATTLE_CONFIG,
  )
  const combatants = state.combatants.map((combatant) =>
    combatant.teamId === 'player'
      ? {
          ...combatant,
          basicAttackProgress: 1,
          targetId: 'enemy',
        }
      : combatant
  )
  const resolved = resolveBasicAttacks(
    combatants,
    [],
    state.nextEffectSequence,
    BATTLE_CONFIG,
    state.encounterId,
    0,
  )
  const firstAttacker = resolved.combatants.find(
    ({ instanceId }) => instanceId === 'attacker-a',
  )
  const secondAttacker = resolved.combatants.find(
    ({ instanceId }) => instanceId === 'attacker-b',
  )

  assert.ok(firstAttacker)
  assert.ok(secondAttacker)
  assert.equal(firstAttacker.activeSkillProgress, 0)
  assert.equal(secondAttacker.activeSkillProgress, progressRatio)
})

test('rescue instinct selects one stable ally after multi-target active-skill damage', () => {
  const enemyAttack = 100
  const survivalHealth = getWhirlwindSurvivalHealth(enemyAttack)
  const shieldAction = resolvePassiveAbilityConfig({
    level: 1,
    passiveAbilityId: 'rescue_instinct',
  }).effects.flatMap((effect) =>
    effect.type === 'reaction'
      ? effect.actions.filter(
          ({ type }) => type === 'apply_status',
        )
      : []
  )[0]
  assert.equal(shieldAction?.type, 'apply_status')
  if (shieldAction?.type !== 'apply_status') {
    return
  }
  const state = createBattleState(
    createBattleSetup(
      [
        createCombatantSetup({
          instanceId: 'rescuer',
          passiveAbilities: [{
            id: 'rescue_instinct',
            level: 1,
          }],
          positionX: 46,
          stats: { defense: 10, health: survivalHealth },
        }),
        createCombatantSetup({
          instanceId: 'ally-a',
          positionX: 48,
          stats: { defense: 0, health: survivalHealth },
        }),
        createCombatantSetup({
          instanceId: 'ally-b',
          positionX: 52,
          stats: { defense: 0, health: survivalHealth },
        }),
      ],
      [createCombatantSetup({
        activeSkillId: 'whirlwind_slash',
        activeSkillLevel: 4,
        instanceId: 'enemy-caster',
        positionX: 50,
        stats: { attack: enemyAttack },
        teamId: 'enemy',
      })],
    ),
    BATTLE_CONFIG,
  )
  const caster = state.combatants.find(
    ({ instanceId }) => instanceId === 'enemy-caster',
  )
  const firstTarget = state.combatants.find(
    ({ instanceId }) => instanceId === 'ally-a',
  )
  assert.ok(caster)
  assert.ok(firstTarget)
  const resolved = resolveCompletedActiveSkills(
    state.combatants.map((combatant) =>
      combatant.instanceId === caster.instanceId
        ? {
            ...combatant,
            currentAction: {
              type: 'active_skill',
              skillId: combatant.activeSkillId,
              targetId: firstTarget.instanceId,
              remainingSeconds: 0,
            },
          }
        : combatant
    ),
    [],
    state.nextEffectSequence,
    BATTLE_CONFIG,
    state.encounterId,
    0,
  )
  const shieldedIds = resolved.combatants
    .filter((combatant) =>
      combatant.statuses.some(
        ({ statusId }) =>
          statusId === shieldAction.status.statusId,
      )
    )
    .map(({ instanceId }) => instanceId)

  assert.deepEqual(shieldedIds, ['ally-a'])
})
