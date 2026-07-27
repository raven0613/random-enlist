import {
  TARGET_LOCK_STRATEGIES,
  TARGET_PRIORITIES,
} from '../targeting.ts'
import type {
  ActiveSkillDefinition,
  ActiveSkillEffectDefinition,
} from './activeSkillTypes.ts'
import {
  ACTIVE_SKILL_BRANCH_DEFINITIONS,
} from './activeSkillBranchDefinitions.ts'

function createAreaDamage(
  damageMultiplier: number,
  radius: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'whirlwind_damage',
    trigger: 'cast_complete',
    target: {
      type: 'nearby_enemies',
      center: 'source',
      radius,
      distanceMeasurement: 'edges',
    },
    type: 'damage',
    damageMultiplier,
  }
}

function createHealing(
  ratio: number,
  maximum: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'whirlwind_healing',
    trigger: 'after_skill_damage',
    target: { type: 'source' },
    type: 'heal_from_damage',
    actualHealthDamageRatio: ratio,
    maximumSourceAttackMultiplier: maximum,
  }
}

function createGuard(
  ratio: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'whirlwind_guard',
    trigger: 'after_skill_damage',
    target: { type: 'source' },
    type: 'apply_status',
    applicationsPerTarget: {
      type: 'hit_count',
      maximum: 3,
    },
    status: {
      statusId: 'whirlwind_guard',
      tags: ['buff'],
      durationSeconds: 3,
      maximumStacks: 3,
      stackingGroup: 'whirlwind_guard',
      stackingScope: 'per_source_target',
      stackingPolicy: 'stack_by_source',
      sourceDeathPolicy: 'persist',
      payload: {
        type: 'attribute_modifier',
        attribute: 'damage_taken',
        layer: 'whirlwind_guard',
        operation: 'additive',
        ratio,
      },
    },
  }
}

function createPull(
  distance: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'whirlwind_pull',
    trigger: 'after_skill_damage',
    target: { type: 'hit_targets' },
    type: 'forced_displacement',
    direction: 'toward_source',
    distance,
  }
}

const SLOW = {
  effectId: 'whirlwind_slow',
  trigger: 'after_skill_damage',
  target: { type: 'hit_targets' },
  type: 'apply_status',
  status: {
    statusId: 'whirlwind_slow',
    tags: ['debuff'],
    durationSeconds: 3,
    maximumStacks: 1,
    stackingGroup: 'whirlwind_slow',
    stackingScope: 'per_source_target',
    stackingPolicy: 'highest',
    sourceDeathPolicy: 'persist',
    payload: {
      type: 'attribute_modifier',
      attribute: 'movement_speed',
      layer: 'whirlwind_slow',
      operation: 'highest',
      ratio: -0.25,
    },
  },
} as const satisfies ActiveSkillEffectDefinition

const STUN = {
  effectId: 'whirlwind_stun',
  trigger: 'after_skill_damage',
  condition: {
    type: 'hit_count_at_least',
    count: 3,
  },
  target: { type: 'hit_targets' },
  type: 'apply_status',
  status: {
    statusId: 'stun',
    tags: ['control', 'debuff'],
    durationSeconds: 0.6,
    maximumStacks: 1,
    stackingGroup: 'stun',
    stackingScope: 'per_source_target',
    stackingPolicy: 'independent',
    sourceDeathPolicy: 'persist',
    payload: {
      type: 'control',
      controlType: 'stun',
    },
  },
} as const satisfies ActiveSkillEffectDefinition

export const WHIRLWIND_SLASH_DEFINITION = {
  id: 'whirlwind_slash',
  displayName: '旋身斬',
  iconId: 'whirlwind_slash',
  base: {
    cooldownSeconds: 5.5,
    castSeconds: 0.65,
    targeting: {
      castRangeRatio: 0.14,
      priority: TARGET_PRIORITIES.nearestEnemy,
      lockStrategy: TARGET_LOCK_STRATEGIES.perAction,
    },
    controlAccumulation: {
      stun: 'continue',
      sleep: 'continue',
    },
    delivery: { type: 'instant' },
    effects: [createAreaDamage(1.15, 14)],
  },
  fixedUpgrades: {
    level2: {
      replaceEffects: [createAreaDamage(1.32, 14)],
    },
    level3: {
      replaceEffects: [createAreaDamage(1.32, 18)],
    },
    level4: {
      replaceEffects: [createAreaDamage(1.7, 18)],
    },
  },
  branches: {
    A: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.whirlwind_slash.A
          .presentation,
      level5: {
        replaceEffects: [createAreaDamage(1.9, 18)],
      },
      level6: {
        replaceEffects: [createAreaDamage(1.9, 21)],
      },
      level7: { cooldownSeconds: 5 },
      level8: {
        cooldownSeconds: 4.8,
        replaceEffects: [createAreaDamage(2.1, 21)],
      },
    },
    B: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.whirlwind_slash.B
          .presentation,
      level5: {
        addEffects: [createHealing(0.2, 0.5)],
      },
      level6: {
        replaceEffects: [createHealing(0.28, 0.75)],
      },
      level7: {
        addEffects: [createGuard(-0.08)],
      },
      level8: {
        replaceEffects: [
          createHealing(0.35, 1),
          createGuard(-0.1),
        ],
      },
    },
    C: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.whirlwind_slash.C
          .presentation,
      level5: {
        addEffects: [createPull(8)],
      },
      level6: {
        replaceEffects: [createPull(12)],
      },
      level7: {
        addEffects: [SLOW],
      },
      level8: {
        replaceEffects: [
          createAreaDamage(1.7, 22),
          createPull(16),
        ],
        addEffects: [STUN],
      },
    },
  },
} as const satisfies ActiveSkillDefinition
