import assert from 'node:assert/strict'
import test from 'node:test'
import {
  COMBAT_FEEDBACK_CONFIG,
} from '../../../src/configs/combat/combatFeedback.ts'
import {
  sampleCombatTextAnimation,
} from '../../../src/components/expedition/battle/combatTextAnimation.ts'
import {
  resolveCombatTextPresentation,
} from '../../../src/components/expedition/battle/combatTextPresentation.ts'
import {
  decideCombatTextAdmission,
  findCombatTextMergeIndex,
  getCombatTextSlotIndex,
} from '../../../src/components/expedition/battle/combatTextAdmission.ts'
import type {
  BattleDamageEvent,
} from '../../../src/service/combat/battle/combatTypes.ts'

const ACTIVE_SKILL_ID = 'explosive_fireball'

function createDamageEvent(
  overrides: Partial<BattleDamageEvent> = {},
): BattleDamageEvent {
  return {
    type: 'damage',
    actionId: 'damage-action',
    sourceId: 'source',
    targetId: 'target',
    kind: 'active_skill',
    rawDamage: 20,
    finalDamage: 20,
    shieldAbsorbed: 0,
    actualHealthDamage: 20,
    defeated: false,
    damage: 20,
    damageSource: {
      type: 'active_skill',
      activeSkillId: ACTIVE_SKILL_ID,
    },
    ...overrides,
  }
}

test('samples the configured three-stage animation at its boundaries', () => {
  const { animation } = COMBAT_FEEDBACK_CONFIG
  const start = sampleCombatTextAnimation(animation, 0, 1)
  const impactEnd = sampleCombatTextAnimation(
    animation,
    animation.impactSeconds,
    1,
  )
  const settleEnd = sampleCombatTextAnimation(
    animation,
    animation.settleEndSeconds,
    1,
  )
  const finished = sampleCombatTextAnimation(
    animation,
    animation.totalSeconds,
    1,
  )

  assert.equal(start.scale, animation.startScale)
  assert.equal(start.alpha, animation.startAlpha)
  assert.equal(
    impactEnd.scale,
    animation.impactPeakScale,
  )
  assert.equal(settleEnd.scale, animation.settleScale)
  assert.equal(finished.alpha, animation.endAlpha)
  assert.equal(finished.finished, true)
  assert.ok(
    finished.offsetY < start.offsetY,
    'damage text should rise instead of falling',
  )
})

test('uses source-specific colors and sustained-damage modifiers from config', () => {
  const active = resolveCombatTextPresentation(
    createDamageEvent(),
    1_000,
    COMBAT_FEEDBACK_CONFIG,
  )
  const periodic = resolveCombatTextPresentation(
    createDamageEvent({
      kind: 'periodic',
    }),
    1_000,
    COMBAT_FEEDBACK_CONFIG,
  )
  const unknownSystem = resolveCombatTextPresentation(
    createDamageEvent({
      damageSource: {
        type: 'system',
        sourceId: 'unknown-system',
      },
      kind: 'area',
    }),
    1_000,
    COMBAT_FEEDBACK_CONFIG,
  )

  assert.equal(
    active.color,
    COMBAT_FEEDBACK_CONFIG.colors.activeSkills[
      ACTIVE_SKILL_ID
    ],
  )
  assert.equal(
    active.fontSize,
    COMBAT_FEEDBACK_CONFIG.fontSizes.activeSkill,
  )
  assert.equal(
    periodic.fontSize,
    active.fontSize
      * COMBAT_FEEDBACK_CONFIG.sustained.fontSizeMultiplier,
  )
  assert.equal(
    periodic.alpha,
    active.alpha
      * COMBAT_FEEDBACK_CONFIG.sustained.alphaMultiplier,
  )
  assert.equal(
    unknownSystem.color,
    COMBAT_FEEDBACK_CONFIG.colors.systemFallback,
  )
})

test('marks damage as heavy using the configured health-ratio threshold', () => {
  const { heavyDamage } = COMBAT_FEEDBACK_CONFIG
  const targetMaximumHealth = 100
  const belowThreshold = resolveCombatTextPresentation(
    createDamageEvent({
      finalDamage:
        targetMaximumHealth
        * heavyDamage.targetMaximumHealthRatio
        - 0.001,
    }),
    targetMaximumHealth,
    COMBAT_FEEDBACK_CONFIG,
  )
  const atThreshold = resolveCombatTextPresentation(
    createDamageEvent({
      finalDamage:
        targetMaximumHealth
        * heavyDamage.targetMaximumHealthRatio,
    }),
    targetMaximumHealth,
    COMBAT_FEEDBACK_CONFIG,
  )

  assert.equal(belowThreshold.isHeavy, false)
  assert.equal(atThreshold.isHeavy, true)
  assert.equal(
    atThreshold.fontSize,
    COMBAT_FEEDBACK_CONFIG.fontSizes.activeSkill
      * heavyDamage.fontSizeMultiplier,
  )
})

test('merges only sustained damage from the same recent source', () => {
  const entry = {
    damage: 4,
    elapsedSeconds:
      COMBAT_FEEDBACK_CONFIG.sustained.mergeWindowSeconds,
    priority:
      COMBAT_FEEDBACK_CONFIG.priorityByDamageKind.periodic,
    slotIndex: 0,
    sourceKey: 'active:poison_knife',
    targetId: 'target',
  }

  assert.equal(
    findCombatTextMergeIndex(
      [entry],
      'target',
      entry.sourceKey,
      true,
      COMBAT_FEEDBACK_CONFIG.sustained.mergeWindowSeconds,
    ),
    0,
  )
  assert.equal(
    findCombatTextMergeIndex(
      [entry],
      'target',
      entry.sourceKey,
      false,
      COMBAT_FEEDBACK_CONFIG.sustained.mergeWindowSeconds,
    ),
    null,
  )
  assert.equal(
    findCombatTextMergeIndex(
      [entry],
      'target',
      'active:explosive_fireball',
      true,
      COMBAT_FEEDBACK_CONFIG.sustained.mergeWindowSeconds,
    ),
    null,
  )
})

test('keeps deterministic target slots and drops lower-priority overflow', () => {
  const entries = Array.from(
    {
      length:
        COMBAT_FEEDBACK_CONFIG.limits.maximumPerTarget,
    },
    (_, slotIndex) => ({
      damage: 10,
      elapsedSeconds: 0,
      priority:
        COMBAT_FEEDBACK_CONFIG.priorityByDamageKind.basic_attack,
      slotIndex,
      sourceKey: `basic:${slotIndex}`,
      targetId: 'target',
    }),
  )
  const lowPriorityArea = createDamageEvent({
    kind: 'area',
  })
  const highPrioritySkill = createDamageEvent({
    finalDamage: 30,
  })

  assert.equal(
    getCombatTextSlotIndex(
      entries.slice(0, -1),
      'target',
      COMBAT_FEEDBACK_CONFIG.limits.maximumPerTarget,
    ),
    entries.length - 1,
  )
  assert.deepEqual(
    decideCombatTextAdmission(
      entries,
      lowPriorityArea,
      COMBAT_FEEDBACK_CONFIG,
    ),
    {
      type: 'drop',
    },
  )
  assert.deepEqual(
    decideCombatTextAdmission(
      entries,
      highPrioritySkill,
      COMBAT_FEEDBACK_CONFIG,
    ),
    {
      type: 'replace',
      index: 0,
    },
  )
})
