import assert from 'node:assert/strict'
import test from 'node:test'
import {
  FUSION_CONFIG,
} from '../../../src/configs/fusion/fusionConfig.ts'
import {
  calculateNewSkillDiscoveryChance,
} from '../../../src/service/fusion/calculateNewSkillDiscoveryChance.ts'

test('uses the base discovery chance for one material', () => {
  assert.equal(
    calculateNewSkillDiscoveryChance({
      config: FUSION_CONFIG,
      materialCount: 1,
    }),
    FUSION_CONFIG.baseNewSkillDiscoveryChance,
  )
})

test('adds the configured chance once for every extra material', () => {
  const materialCount = 3
  const expectedChance = Math.min(
    FUSION_CONFIG.baseNewSkillDiscoveryChance
      + FUSION_CONFIG.additionalNewSkillDiscoveryChancePerExtraMaterial
        * (materialCount - 1),
    FUSION_CONFIG.maximumNewSkillDiscoveryChance,
  )

  assert.equal(
    calculateNewSkillDiscoveryChance({
      config: FUSION_CONFIG,
      materialCount,
    }),
    expectedChance,
  )
})

test('never exceeds maximumNewSkillDiscoveryChance', () => {
  const materialCount = Number.MAX_SAFE_INTEGER

  assert.equal(
    calculateNewSkillDiscoveryChance({
      config: FUSION_CONFIG,
      materialCount,
    }),
    FUSION_CONFIG.maximumNewSkillDiscoveryChance,
  )
})

test('rejects a material count below one', () => {
  assert.throws(
    () => calculateNewSkillDiscoveryChance({
      config: FUSION_CONFIG,
      materialCount: 0,
    }),
    /Cannot calculate new skill discovery chance: material count must be a positive integer/,
  )
})

test('reports the invalid probability field name', () => {
  assert.throws(
    () => calculateNewSkillDiscoveryChance({
      config: {
        ...FUSION_CONFIG,
        maximumNewSkillDiscoveryChance: 2,
      },
      materialCount: 1,
    }),
    /maximumNewSkillDiscoveryChance must be between 0 and 1/,
  )
})

test('rejects a base chance above the configured maximum', () => {
  assert.throws(
    () => calculateNewSkillDiscoveryChance({
      config: {
        ...FUSION_CONFIG,
        baseNewSkillDiscoveryChance:
          FUSION_CONFIG.maximumNewSkillDiscoveryChance,
        maximumNewSkillDiscoveryChance:
          FUSION_CONFIG.baseNewSkillDiscoveryChance,
      },
      materialCount: 1,
    }),
    /baseNewSkillDiscoveryChance must not exceed maximumNewSkillDiscoveryChance/,
  )
})
