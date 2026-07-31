import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ACTIVE_SKILL_DEFINITIONS,
  ACTIVE_SKILLS,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  PASSIVE_ABILITIES,
} from '../../../src/configs/combat/passiveAbilities.ts'
import {
  resolveActiveSkillConfig,
} from '../../../src/service/combat/skills/resolveActiveSkillConfig.ts'
import {
  resolvePassiveAbilityConfig,
} from '../../../src/service/combat/passives/resolvePassiveAbilityConfig.ts'

test('teamwork skills are available from the public skill pools', () => {
  const activeSkillIds = new Set<string>(
    ACTIVE_SKILLS.map(({ id }) => id),
  )

  assert.ok(activeSkillIds.has('tactical_mark'))
  assert.ok(activeSkillIds.has('abnormal_resonance'))
  assert.ok(!activeSkillIds.has('rallying_call'))
  assert.ok(
    ACTIVE_SKILL_DEFINITIONS.some(
      ({ id }) => id === 'rallying_call',
    ),
  )
  assert.ok(PASSIVE_ABILITIES.some(({ id }) => id === 'momentum_recovery'))
  assert.ok(PASSIVE_ABILITIES.some(({ id }) => id === 'overflow_care'))
})

test('tactical mark resolves each route from the documented values', () => {
  const level1 = resolveActiveSkillConfig({
    branch: null,
    level: 1,
    skillId: 'tactical_mark',
  })
  const level8A = resolveActiveSkillConfig({
    branch: 'A',
    level: 8,
    skillId: 'tactical_mark',
  })
  const level8B = resolveActiveSkillConfig({
    branch: 'B',
    level: 8,
    skillId: 'tactical_mark',
  })
  const level8C = resolveActiveSkillConfig({
    branch: 'C',
    level: 8,
    skillId: 'tactical_mark',
  })
  const getMark = (skill: typeof level1) => {
    const effect = skill.effects.find(
      ({ effectId }) => effectId === 'tactical_mark_status',
    )

    assert.equal(effect?.type, 'apply_status')
    assert.equal(effect?.type === 'apply_status'
      && effect.status.payload.type, 'cooperative_mark')

    if (
      effect?.type !== 'apply_status'
      || effect.status.payload.type !== 'cooperative_mark'
    ) {
      throw new Error('Missing cooperative mark effect')
    }

    return effect.status
  }
  const level1Mark = getMark(level1)

  assert.equal(level1.delivery.type, 'projectile')
  assert.equal(level1Mark.payload.type, 'cooperative_mark')
  assert.ok(getMark(level8A).maximumStacks > level1Mark.maximumStacks)
  assert.ok(getMark(level8B).durationSeconds > level1Mark.durationSeconds)
  assert.equal(getMark(level8C).payload.type, 'cooperative_mark')
  const markA = getMark(level8A)
  const markB = getMark(level8B)
  const markC = getMark(level8C)
  if (
    markA.payload.type === 'cooperative_mark'
    && markB.payload.type === 'cooperative_mark'
    && markC.payload.type === 'cooperative_mark'
  ) {
    assert.ok(
      markA.payload.damageMultiplierPerCharge
        > level1Mark.payload.damageMultiplierPerCharge,
    )
    assert.ok((markB.payload.consumerProgressRatio ?? 0) > 0)
    assert.ok((markC.payload.maximumTransfers ?? 0) > 0)
  }
})

test('abnormal resonance resolves damage, cap, extension, and control routes', () => {
  const level1 = resolveActiveSkillConfig({
    branch: null,
    level: 1,
    skillId: 'abnormal_resonance',
  })
  const level4 = resolveActiveSkillConfig({
    branch: null,
    level: 4,
    skillId: 'abnormal_resonance',
  })
  const level8A = resolveActiveSkillConfig({
    branch: 'A',
    level: 8,
    skillId: 'abnormal_resonance',
  })
  const level8B = resolveActiveSkillConfig({
    branch: 'B',
    level: 8,
    skillId: 'abnormal_resonance',
  })
  const level8C = resolveActiveSkillConfig({
    branch: 'C',
    level: 8,
    skillId: 'abnormal_resonance',
  })
  const getDamageScaling = (skill: typeof level4) => {
    const effect = skill.effects.find(
      ({ effectId }) => effectId === 'resonance_damage',
    )

    assert.equal(effect?.type, 'damage')
    if (effect?.type !== 'damage') {
      throw new Error('Missing resonance damage')
    }
    const scaling = effect.scalings?.find(
      ({ type }) => type === 'target_status_categories',
    )
    assert.equal(scaling?.type, 'target_status_categories')
    if (scaling?.type !== 'target_status_categories') {
      throw new Error('Missing category scaling')
    }

    return { effect, scaling }
  }

  assert.ok(
    (level4.targeting.areaTargetRadius ?? 0)
      > (level1.targeting.areaTargetRadius ?? 0),
  )
  assert.ok(
    getDamageScaling(level8A).effect.damageMultiplier
      > getDamageScaling(level4).effect.damageMultiplier,
  )
  assert.ok(
    getDamageScaling(level8A).scaling.maximumCategories
      > getDamageScaling(level4).scaling.maximumCategories,
  )
  const extension = level8B.effects.find(
    ({ effectId }) => effectId === 'resonance_extension',
  )
  assert.equal(extension?.type, 'extend_status_durations')
  if (extension?.type === 'extend_status_durations') {
    assert.ok(extension.maximumStatuses > 1)
    assert.ok(extension.seconds > 0)
  }
  const slow = level8C.effects.find(
    ({ effectId }) => effectId === 'resonance_slow',
  )
  const stun = level8C.effects.find(
    ({ effectId }) => effectId === 'resonance_stun',
  )
  assert.equal(slow?.type, 'apply_status')
  assert.equal(stun?.type, 'apply_status')
  if (slow?.type === 'apply_status') {
    assert.ok(slow.status.durationSeconds > 0)
  }
  if (
    stun?.type === 'apply_status'
    && stun.status.payload.type === 'control'
  ) {
    assert.equal(stun.status.payload.controlType, 'stun')
    assert.ok(stun.status.durationSeconds > 0)
  }
})

test('new passive configs preserve their level breakpoints', () => {
  const momentum3 = resolvePassiveAbilityConfig({
    level: 3,
    passiveAbilityId: 'momentum_recovery',
  })
  const momentum5 = resolvePassiveAbilityConfig({
    level: 5,
    passiveAbilityId: 'momentum_recovery',
  })
  const overflow1 = resolvePassiveAbilityConfig({
    level: 1,
    passiveAbilityId: 'overflow_care',
  }).effects[0]
  const overflow5 = resolvePassiveAbilityConfig({
    level: 5,
    passiveAbilityId: 'overflow_care',
  })

  assert.deepEqual(
    momentum3.effects.map(({ role }) => role),
    ['core', 'feature'],
  )
  assert.deepEqual(
    momentum5.effects.map(({ role }) => role),
    ['core', 'feature'],
  )
  assert.equal(overflow1?.type, 'received_healing_multiplier')
  if (overflow1?.type === 'received_healing_multiplier') {
    assert.ok(overflow1.multiplier > 1)
  }
  const overflowShield = overflow5.effects.find(
    ({ effectId }) => effectId === 'overflow_shield',
  )
  assert.equal(overflowShield?.type, 'reaction')
  if (
    overflowShield?.type === 'reaction'
    && overflowShield.trigger.type === 'healing_threshold_crossed'
  ) {
    assert.ok(overflowShield.trigger.healthRatio > 0)
    assert.equal(overflowShield.actions[0]?.type, 'apply_healing_ratio_shield')
  }
})
