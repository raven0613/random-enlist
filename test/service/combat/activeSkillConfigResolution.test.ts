import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ACTIVE_SKILL_DEFINITIONS,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  TARGET_LOCK_STRATEGIES,
  TARGET_PRIORITIES,
} from '../../../src/configs/combat/targeting.ts'
import type {
  ActiveSkillDefinition,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  resolveActiveSkillConfig,
} from '../../../src/service/combat/skills/resolveActiveSkillConfig.ts'
import {
  validateActiveSkillDefinitions,
} from '../../../src/service/combat/skills/validateActiveSkillDefinitions.ts'

const EMPTY_BRANCH = {
  presentation: {
    displayName: '測試分支',
    level5Description: '測試 Lv5 效果',
    level6Description: '測試 Lv6 效果',
    level7Description: '測試 Lv7 效果',
    level8Description: '測試 Lv8 效果',
    finalDescription: '測試最終特色',
  },
  level5: {},
  level6: {},
  level7: {},
  level8: {},
} as const

function createDefinition(): ActiveSkillDefinition {
  return {
    id: 'test_skill',
    displayName: '測試技能',
    iconId: 'test_skill',
    base: {
      cooldownSeconds: 10,
      castSeconds: 1,
      targeting: {
        castRangeRatio: 0.5,
        priority: TARGET_PRIORITIES.nearestEnemy,
        lockStrategy: TARGET_LOCK_STRATEGIES.perAction,
      },
      controlAccumulation: {
        stun: 'continue',
        sleep: 'continue',
      },
      delivery: {
        type: 'instant',
      },
      effects: [{
        effectId: 'main_hit',
        trigger: 'cast_complete',
        target: {
          type: 'selected_target',
        },
        type: 'damage',
        damageMultiplier: 1,
      }],
    },
    fixedUpgrades: {
      level2: {
        castSeconds: 0.8,
      },
      level3: {
        replaceEffects: [{
          effectId: 'main_hit',
          trigger: 'cast_complete',
          target: {
            type: 'selected_target',
          },
          type: 'damage',
          damageMultiplier: 1.2,
        }],
      },
      level4: {
        addEffects: [{
          effectId: 'bonus_hit',
          trigger: 'cast_complete',
          target: {
            type: 'selected_target',
          },
          type: 'damage',
          damageMultiplier: 0.3,
        }],
      },
    },
    branches: {
      A: {
        presentation: {
          ...EMPTY_BRANCH.presentation,
          displayName: '測試分支 A',
        },
        level5: {
          cooldownSeconds: 8,
        },
        level6: {
          replaceEffects: [{
            effectId: 'main_hit',
            trigger: 'cast_complete',
            target: {
              type: 'selected_target',
            },
            type: 'damage',
            damageMultiplier: 1.5,
          }],
        },
        level7: {
          removeEffectIds: ['bonus_hit'],
        },
        level8: {
          addEffects: [{
            effectId: 'finisher',
            trigger: 'cast_complete',
            target: {
              type: 'selected_target',
            },
            type: 'damage',
            damageMultiplier: 0.8,
          }],
        },
      },
      B: EMPTY_BRANCH,
      C: EMPTY_BRANCH,
    },
  }
}

test('resolves fixed upgrades before the selected branch without mutating definitions', () => {
  const definition = createDefinition()
  const definitionBeforeResolution = structuredClone(definition)
  const level4 = resolveActiveSkillConfig({
    branch: null,
    definitions: [definition],
    level: 4,
    skillId: definition.id,
  })
  const level8A = resolveActiveSkillConfig({
    branch: 'A',
    definitions: [definition],
    level: 8,
    skillId: definition.id,
  })

  assert.equal(level4.castSeconds, 0.8)
  assert.equal(level4.branch, null)
  assert.deepEqual(
    level4.effects.map(({ effectId }) => effectId),
    ['main_hit', 'bonus_hit'],
  )
  assert.equal(level8A.cooldownSeconds, 8)
  assert.equal(level8A.branch, 'A')
  assert.deepEqual(
    level8A.effects.map(({ effectId }) => effectId),
    ['main_hit', 'finisher'],
  )
  const mainHit = level8A.effects.find(
    ({ effectId }) => effectId === 'main_hit',
  )

  assert.equal(mainHit?.type, 'damage')

  if (mainHit?.type === 'damage') {
    assert.equal(mainHit.damageMultiplier, 1.5)
  }

  assert.deepEqual(definition, definitionBeforeResolution)
})

test('preserves condition-based timing fields in resolved combat config', () => {
  const definition = ACTIVE_SKILL_DEFINITIONS.find(
    ({ id }) => id === 'gale_arrow',
  )
  assert.ok(definition)

  const level3 = resolveActiveSkillConfig({
    branch: null,
    level: 3,
    skillId: definition.id,
  })
  const level7B = resolveActiveSkillConfig({
    branch: 'B',
    level: 7,
    skillId: definition.id,
  })

  assert.deepEqual(
    level3.cooldownStatusModifier,
    definition.fixedUpgrades.level3.cooldownStatusModifier,
  )
  assert.deepEqual(
    level7B.conditionalCast,
    definition.branches.B.level7.conditionalCast,
  )
})

test('requires a branch only from active skill level five onward', () => {
  const definition = createDefinition()

  assert.throws(
    () => resolveActiveSkillConfig({
      branch: null,
      definitions: [definition],
      level: 5,
      skillId: definition.id,
    }),
    /test_skill.*level 5.*branch/i,
  )
  assert.throws(
    () => resolveActiveSkillConfig({
      branch: 'A',
      definitions: [definition],
      level: 4,
      skillId: definition.id,
    }),
    /test_skill.*level 4.*branch/i,
  )
})

test('rejects an unknown skill and levels outside the supported range', () => {
  const definition = createDefinition()

  assert.throws(
    () => resolveActiveSkillConfig({
      branch: null,
      definitions: [definition],
      level: 1,
      skillId: 'missing_skill',
    }),
    /missing_skill.*not found/i,
  )
  assert.throws(
    () => resolveActiveSkillConfig({
      branch: null,
      definitions: [definition],
      level: 0,
      skillId: definition.id,
    }),
    /test_skill.*level 0/i,
  )
  assert.throws(
    () => resolveActiveSkillConfig({
      branch: 'A',
      definitions: [definition],
      level: 9,
      skillId: definition.id,
    }),
    /test_skill.*level 9/i,
  )
})

test('validates duplicate identifiers and upgrade references with context', () => {
  const definition = createDefinition()
  const duplicateEffectDefinition: ActiveSkillDefinition = {
    ...definition,
    base: {
      ...definition.base,
      effects: [
        ...definition.base.effects,
        {
          ...definition.base.effects[0],
        },
      ],
    },
  }
  const missingReplacementDefinition: ActiveSkillDefinition = {
    ...definition,
    fixedUpgrades: {
      ...definition.fixedUpgrades,
      level2: {
        replaceEffects: [{
          effectId: 'missing_effect',
          trigger: 'cast_complete',
          target: {
            type: 'selected_target',
          },
          type: 'damage',
          damageMultiplier: 1,
        }],
      },
    },
  }

  assert.throws(
    () => validateActiveSkillDefinitions([
      definition,
      definition,
    ]),
    /duplicate active skill.*test_skill/i,
  )
  assert.throws(
    () => validateActiveSkillDefinitions([
      duplicateEffectDefinition,
    ]),
    /test_skill.*duplicate effect.*main_hit/i,
  )
  assert.throws(
    () => validateActiveSkillDefinitions([
      missingReplacementDefinition,
    ]),
    /test_skill.*level2.*missing_effect/i,
  )
})

test('validates status settings and status-scoped triggers', () => {
  const definition = createDefinition()
  const invalidStatusDefinition: ActiveSkillDefinition = {
    ...definition,
    base: {
      ...definition.base,
      effects: [{
        effectId: 'invalid_status',
        trigger: 'cast_complete',
        target: {
          type: 'selected_target',
        },
        type: 'apply_status',
        status: {
          statusId: 'test_status',
          tags: ['debuff'],
          durationSeconds: 0,
          maximumStacks: 1,
          stackingGroup: 'test_status',
          stackingScope: 'per_source_target',
          stackingPolicy: 'refresh_by_source',
          sourceDeathPolicy: 'persist',
          payload: {
            type: 'attribute_modifier',
            attribute: 'defense',
            layer: 'test',
            operation: 'additive',
            ratio: -0.1,
          },
        },
      }],
    },
  }
  const unscopedTriggerDefinition: ActiveSkillDefinition = {
    ...definition,
    base: {
      ...definition.base,
      effects: [
        ...definition.base.effects,
        {
          effectId: 'unscoped_expiry',
          trigger: 'status_expired',
          target: {
            type: 'selected_target',
          },
          type: 'damage',
          damageMultiplier: 1,
        },
      ],
    },
  }

  assert.throws(
    () => validateActiveSkillDefinitions([
      invalidStatusDefinition,
    ]),
    /invalid_status.*durationSeconds/i,
  )
  assert.throws(
    () => validateActiveSkillDefinitions([
      unscopedTriggerDefinition,
    ]),
    /unscoped_expiry.*requires triggerStatusId/i,
  )
})

test('resolves every configured skill at each legal fixed and branch level', () => {
  assert.doesNotThrow(
    () => validateActiveSkillDefinitions(
      ACTIVE_SKILL_DEFINITIONS,
    ),
  )

  for (const definition of ACTIVE_SKILL_DEFINITIONS) {
    for (let level = 1; level <= 4; level += 1) {
      const resolved = resolveActiveSkillConfig({
        branch: null,
        level,
        skillId: definition.id,
      })

      assert.equal(resolved.id, definition.id)
      assert.equal(resolved.level, level)
    }

    for (const branch of ['A', 'B', 'C'] as const) {
      for (let level = 5; level <= 8; level += 1) {
        const resolved = resolveActiveSkillConfig({
          branch,
          level,
          skillId: definition.id,
        })

        assert.equal(resolved.id, definition.id)
        assert.equal(resolved.level, level)
        assert.equal(resolved.branch, branch)
      }
    }
  }
})
