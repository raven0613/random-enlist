import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  BattleExperienceSummary,
} from '../../../src/service/levels/balance/battleExperienceSimulation.ts'
import {
  hasFocusEffectChange,
  hasVisibleBattleChange,
} from '../../../scripts/balance/skillStageExperienceMetrics.ts'

const BASE_SUMMARY = {
  outcome: 'player_defeat',
  simulationTimeSeconds: 30,
  startedWaveCount: 2,
  clearedWaveCount: 1,
  waveOverlapSeconds: 5,
  maximumLivingEnemyCount: 6,
  remainingEnemyCount: 3,
  remainingEnemyHealthRatio: 0.5,
  firstPlayerDefeatTimeSeconds: 20,
  survivingPlayerCount: 0,
  playerHealthRatio: 0,
  leftmostPlayerPositionX: 20,
  firstOutpostDamageTimeSeconds: null,
  minimumOutpostDurability: null,
  remainingOutpostDurability: null,
  focusSkillCastCount: 3,
  focusSkillCastTargetStatusCategoryCounts: {},
  focusSkillEffectiveHitCount: 3,
  focusSkillDamage: 100,
  focusSkillDefeatCount: 0,
  focusMaximumStepDamage: 40,
  focusMaximumStepDefeatCount: 0,
  focusMaximumStepEffectiveHitCount: 2,
  focusHealing: 0,
  focusShieldApplied: 0,
  focusForcedDisplacementDistance: 0,
  focusStatusApplicationCount: 0,
  focusStatusApplicationCounts: {},
  focusPeriodicTickCounts: {},
  otherPlayerSkillCastCount: 5,
  enemySkillCastCount: 4,
  enemyBasicAttackCount: 20,
  playerDamageTaken: 500,
} as const satisfies BattleExperienceSummary

function createSummary(
  overrides: Partial<BattleExperienceSummary>,
): BattleExperienceSummary {
  return { ...BASE_SUMMARY, ...overrides }
}

test('counts a defeat-to-victory outcome change as visible improvement', () => {
  assert.equal(hasVisibleBattleChange(
    createSummary({ outcome: 'player_defeat' }),
    createSummary({ outcome: 'player_victory' }),
  ), true)
})

test('does not count a victory-to-defeat regression as visible improvement', () => {
  assert.equal(hasVisibleBattleChange(
    createSummary({ outcome: 'player_victory' }),
    createSummary({ outcome: 'player_defeat' }),
  ), false)
})

test('counts a material increase in remaining team health as visible improvement', () => {
  assert.equal(hasVisibleBattleChange(
    createSummary({ playerHealthRatio: 0.2 }),
    createSummary({ playerHealthRatio: 0.35 }),
  ), true)
})

test('counts materially fewer enemy actions as visible improvement', () => {
  assert.equal(hasVisibleBattleChange(
    createSummary({ enemyBasicAttackCount: 20 }),
    createSummary({ enemyBasicAttackCount: 15 }),
  ), true)
})

test('counts additional allied active skills as visible improvement', () => {
  assert.equal(hasVisibleBattleChange(
    createSummary({ otherPlayerSkillCastCount: 5 }),
    createSummary({ otherPlayerSkillCastCount: 7 }),
  ), true)
})

test('counts a material rightward frontline shift as visible improvement', () => {
  assert.equal(hasVisibleBattleChange(
    createSummary({ leftmostPlayerPositionX: 20 }),
    createSummary({ leftmostPlayerPositionX: 25 }),
  ), true)
})

test('counts materially less player damage taken as visible improvement', () => {
  assert.equal(hasVisibleBattleChange(
    createSummary({ playerDamageTaken: 500 }),
    createSummary({ playerDamageTaken: 400 }),
  ), true)
})

test('uses relative damage prevention at smaller health scales', () => {
  assert.equal(hasVisibleBattleChange(
    createSummary({ playerDamageTaken: 50 }),
    createSummary({ playerDamageTaken: 40 }),
  ), true)
})

test('counts clearing one additional wave as visible improvement', () => {
  assert.equal(hasVisibleBattleChange(
    createSummary({ clearedWaveCount: 1 }),
    createSummary({ clearedWaveCount: 2 }),
  ), true)
})

test('attributes faster clears to a larger single-cast burst', () => {
  assert.equal(hasFocusEffectChange(
    createSummary({
      focusSkillDamage: 100,
      focusMaximumStepDamage: 40,
    }),
    createSummary({
      focusSkillDamage: 90,
      focusMaximumStepDamage: 60,
    }),
  ), true)
})

test('attributes faster clears to more simultaneous effective targets', () => {
  assert.equal(hasFocusEffectChange(
    createSummary({ focusMaximumStepEffectiveHitCount: 2 }),
    createSummary({ focusMaximumStepEffectiveHitCount: 4 }),
  ), true)
})
