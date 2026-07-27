import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ACTIVE_SKILLS,
} from '../../../src/configs/combat/activeSkills.ts'
import type {
  ActiveSkillId,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  BattleRunner,
} from '../../../src/service/combat/battle/BattleRunner.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'
import {
  resolveActiveSkillConfig,
} from '../../../src/service/combat/skills/resolveActiveSkillConfig.ts'

function getSkill<SkillId extends ActiveSkillId>(
  skillId: SkillId,
) {
  const skillDefinition = ACTIVE_SKILLS.find(
    ({ id }) => id === skillId,
  )

  assert.ok(skillDefinition)

  return {
    ...resolveActiveSkillConfig({
      branch: null,
      level: 1,
      skillId: skillDefinition.id,
    }),
    id: skillId,
  }
}

test('living combatants fill their active skill gauge and cast before a ready basic attack', () => {
  const skill = getSkill('shield_bash')
  const positionX = BATTLE_CONFIG.playerDeploymentMaximumX
  const runner = new BattleRunner(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'caster',
        positionX,
        activeSkillId: skill.id,
        stats: {
          attacksPerSecond: 1 / skill.cooldownSeconds,
        },
      })],
      [createCombatantSetup({
        instanceId: 'target',
        teamId: 'enemy',
        positionX:
          positionX + BATTLE_CONFIG.defaultPlayerUnitWidth,
        stats: {
          health: 10_000,
          attacksPerSecond: Number.EPSILON,
          movementSpeed: Number.EPSILON,
        },
      })],
    ),
    BATTLE_CONFIG,
  )
  const observedEvents = []

  for (
    let elapsed = 0;
    elapsed < skill.cooldownSeconds;
    elapsed += BATTLE_CONFIG.fixedStepSeconds
  ) {
    observedEvents.push(
      ...runner.advance(BATTLE_CONFIG.fixedStepSeconds),
    )
  }

  const skillStartIndex = observedEvents.findIndex(
    (event) =>
      event.type === 'active_skill_started'
      && event.casterId === 'caster',
  )
  const basicAttackIndex = observedEvents.findIndex(
    (event) =>
      event.type === 'basic_attack'
      && event.attackerId === 'caster',
  )

  assert.ok(skillStartIndex >= 0)
  assert.ok(
    basicAttackIndex === -1 || skillStartIndex < basicAttackIndex,
  )

  const caster = runner.getSnapshot().combatants.find(
    ({ instanceId }) => instanceId === 'caster',
  )

  assert.ok(caster)
  assert.ok(caster.activeSkillProgress < 1)
})

test('a full heal skill without an injured ally stays ready and does not block a basic attack', () => {
  const skill = getSkill('emergency_heal')
  const positionX = BATTLE_CONFIG.playerDeploymentMaximumX
  const runner = new BattleRunner(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'healer',
        positionX,
        activeSkillId: skill.id,
        stats: {
          attacksPerSecond: 1 / skill.cooldownSeconds,
        },
      })],
      [createCombatantSetup({
        instanceId: 'enemy',
        teamId: 'enemy',
        positionX:
          positionX + BATTLE_CONFIG.defaultPlayerUnitWidth,
        activeSkillId: skill.id,
        stats: {
          health: 10_000,
          attacksPerSecond: Number.EPSILON,
          movementSpeed: Number.EPSILON,
        },
      })],
    ),
    BATTLE_CONFIG,
  )
  let skillStarted = false
  let basicAttackStarted = false

  for (
    let elapsed = 0;
    elapsed <= skill.cooldownSeconds;
    elapsed += BATTLE_CONFIG.fixedStepSeconds
  ) {
    const events = runner.advance(BATTLE_CONFIG.fixedStepSeconds)

    skillStarted ||= events.some(
      (event) =>
        event.type === 'active_skill_started'
        && event.casterId === 'healer',
    )
    basicAttackStarted ||= events.some(
      (event) =>
        event.type === 'basic_attack'
        && event.attackerId === 'healer',
    )
  }

  const healer = runner.getSnapshot().combatants.find(
    ({ instanceId }) => instanceId === 'healer',
  )

  assert.ok(healer)
  assert.equal(skillStarted, false)
  assert.equal(basicAttackStarted, true)
  assert.equal(healer.activeSkillProgress, 1)
})

test('a skill gauge starts filling again while its current cast is still running', () => {
  const skill = getSkill('shield_bash')
  const positionX = BATTLE_CONFIG.playerDeploymentMaximumX
  const runner = new BattleRunner(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'caster',
        positionX,
        activeSkillId: skill.id,
        stats: {
          attacksPerSecond: Number.EPSILON,
        },
      })],
      [createCombatantSetup({
        instanceId: 'target',
        teamId: 'enemy',
        positionX:
          positionX + BATTLE_CONFIG.defaultPlayerUnitWidth,
        stats: {
          health: 10_000,
          attacksPerSecond: Number.EPSILON,
          movementSpeed: Number.EPSILON,
        },
      })],
    ),
    BATTLE_CONFIG,
  )

  for (
    let elapsed = 0;
    elapsed < skill.cooldownSeconds;
    elapsed += BATTLE_CONFIG.fixedStepSeconds
  ) {
    runner.advance(BATTLE_CONFIG.fixedStepSeconds)
  }

  runner.advance(BATTLE_CONFIG.fixedStepSeconds)
  const casterDuringAction = runner.getSnapshot().combatants.find(
    ({ instanceId }) => instanceId === 'caster',
  )

  assert.ok(casterDuringAction)
  assert.ok(casterDuringAction.currentAction)
  assert.ok(casterDuringAction.activeSkillProgress > 0)
})

test('a ready short-range skill makes a ranged attacker continue approaching until it can cast', () => {
  const skill = getSkill('shield_bash')
  const runner = new BattleRunner(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'ranged-caster',
        positionX: BATTLE_CONFIG.playerDeploymentMinimumX,
        basicAttackId: 'piercing_shot',
        activeSkillId: skill.id,
        stats: {
          attack: 0,
          attacksPerSecond: Number.EPSILON,
          movementSpeed: 100,
        },
      })],
      [createCombatantSetup({
        instanceId: 'distant-target',
        teamId: 'enemy',
        positionX: BATTLE_CONFIG.enemyDeploymentMaximumX,
        stats: {
          health: 1_000_000,
          defense: 1_000_000,
          attacksPerSecond: Number.EPSILON,
          movementSpeed: Number.EPSILON,
        },
      })],
    ),
    BATTLE_CONFIG,
  )
  let skillStarted = false

  for (
    let step = 0;
    step < 2_000 && !skillStarted;
    step += 1
  ) {
    skillStarted = runner.advance(
      BATTLE_CONFIG.fixedStepSeconds,
    ).some(
      (event) =>
        event.type === 'active_skill_started'
        && event.casterId === 'ranged-caster',
    )
  }

  assert.equal(skillStarted, true)
})
