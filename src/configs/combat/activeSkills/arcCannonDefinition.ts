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

const SELECTED_TARGET = { type: 'selected_target' } as const

function createMainDamage(
  damageMultiplier: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'arc_main_damage',
    trigger: 'cast_complete',
    target: SELECTED_TARGET,
    type: 'damage',
    damageMultiplier,
  }
}

function createChain(
  multipliers: readonly number[],
  searchRadius: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'arc_chain_damage',
    trigger: 'cast_complete',
    target: {
      type: 'chain_enemies',
      maximumTargets: multipliers.length,
      searchRadius,
    },
    type: 'damage',
    damageMultiplier: 1,
    scalings: [{
      type: 'target_order',
      multipliers,
    }],
  }
}

function createMissingTargetDamage(
  damageMultiplierPerMissing: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'arc_missing_target_damage',
    trigger: 'after_skill_damage',
    target: SELECTED_TARGET,
    type: 'damage',
    damageMultiplier: damageMultiplierPerMissing,
    scalings: [{
      type: 'missing_hit_count',
      expectedHits: 3,
      multiplierPerMissing: 1,
    }],
  }
}

function createParalysis(
  ratio: number,
  durationSeconds = 3,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'arc_paralysis',
    trigger: 'after_skill_damage',
    target: { type: 'hit_targets' },
    type: 'apply_status',
    status: {
      statusId: 'arc_paralysis',
      tags: ['debuff'],
      durationSeconds,
      maximumStacks: 1,
      stackingGroup: 'arc_paralysis',
      stackingScope: 'per_source_target',
      stackingPolicy: 'highest',
      sourceDeathPolicy: 'persist',
      payload: {
        type: 'attribute_modifier',
        attribute: 'attacks_per_second',
        layer: 'arc_paralysis',
        operation: 'highest',
        ratio,
      },
    },
  }
}

function createStun(
  durationSeconds: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'arc_final_stun',
    trigger: 'after_skill_damage',
    target: { type: 'last_hit_target' },
    type: 'apply_status',
    status: {
      statusId: 'stun',
      tags: ['control', 'debuff'],
      durationSeconds,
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
  }
}

export const ARC_CANNON_DEFINITION = {
  id: 'arc_cannon',
  displayName: '電弧砲',
  iconId: 'arc_cannon',
  base: {
    cooldownSeconds: 4,
    castSeconds: 0.9,
    targeting: {
      castRangeRatio: 0.7,
      priority: TARGET_PRIORITIES.nearestEnemy,
      lockStrategy: TARGET_LOCK_STRATEGIES.perAction,
    },
    controlAccumulation: {
      stun: 'continue',
      sleep: 'continue',
    },
    delivery: { type: 'instant' },
    effects: [
      createMainDamage(1.3),
      createChain([0.65], 25),
    ],
  },
  fixedUpgrades: {
    level2: {
      replaceEffects: [createMainDamage(1.9)],
    },
    level3: {
      replaceEffects: [
        createMainDamage(2.2),
        createChain([0.9, 0.7], 28),
      ],
    },
    level4: {
      cooldownSeconds: 3.6,
      replaceEffects: [
        createMainDamage(2.5),
        createChain([1.1, 0.9], 42),
      ],
    },
  },
  branches: {
    A: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.arc_cannon.A
          .presentation,
      level5: {
        replaceEffects: [
          createMainDamage(2.8),
          createChain([1.4, 1.2, 0.9], 42),
        ],
      },
      level6: {
        replaceEffects: [
          createMainDamage(3.2),
          createChain([1.9, 1.6, 1.3], 46),
        ],
      },
      level7: {
        cooldownSeconds: 2.9,
        replaceEffects: [
          createMainDamage(3.7),
          createChain([2.1, 1.8, 1.5, 1.1], 50),
        ],
      },
      level8: {
        cooldownSeconds: 2.5,
        replaceEffects: [
          createMainDamage(4.5),
          createChain([2.4, 2, 1.6, 1.3], 55),
        ],
      },
    },
    B: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.arc_cannon.B
          .presentation,
      level5: {
        cooldownSeconds: 3,
        replaceEffects: [createMainDamage(8)],
        addEffects: [createMissingTargetDamage(4)],
      },
      level6: {
        cooldownSeconds: 2.4,
        replaceEffects: [
          createMainDamage(12),
          createMissingTargetDamage(8),
        ],
      },
      level7: {
        cooldownSeconds: 1.8,
        replaceEffects: [createMainDamage(18)],
        conditionalCast: {
          castSeconds: 0.3,
          condition: {
            type: 'available_chain_targets_below',
            count: 2,
            maximumTargets: 2,
            searchRadius: 32,
          },
        },
      },
      level8: {
        cooldownSeconds: 1,
        replaceEffects: [
          createMainDamage(28),
          createMissingTargetDamage(12),
        ],
        addEffects: [{
          effectId: 'arc_isolated_damage',
          trigger: 'after_skill_damage',
          condition: {
            type: 'hit_count_below',
            count: 2,
          },
          target: SELECTED_TARGET,
          type: 'damage',
          damageMultiplier: 10,
        }],
      },
    },
    C: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.arc_cannon.C
          .presentation,
      level5: {
        cooldownSeconds: 3,
        replaceEffects: [createMainDamage(4)],
        addEffects: [createParalysis(-0.25, 4)],
      },
      level6: {
        cooldownSeconds: 2.4,
        replaceEffects: [
          createMainDamage(8),
          createParalysis(-0.38, 5),
        ],
      },
      level7: {
        cooldownSeconds: 1.8,
        replaceEffects: [createMainDamage(14)],
        addEffects: [createStun(1.2)],
      },
      level8: {
        cooldownSeconds: 1,
        replaceEffects: [
          createMainDamage(24),
          createParalysis(-0.5, 6),
          createStun(2),
        ],
      },
    },
  },
} as const satisfies ActiveSkillDefinition
