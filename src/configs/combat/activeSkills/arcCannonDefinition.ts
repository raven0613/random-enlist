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
): ActiveSkillEffectDefinition {
  return {
    effectId: 'arc_paralysis',
    trigger: 'after_skill_damage',
    target: { type: 'hit_targets' },
    type: 'apply_status',
    status: {
      statusId: 'arc_paralysis',
      tags: ['debuff'],
      durationSeconds: 3,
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
      replaceEffects: [createMainDamage(1.55)],
    },
    level3: {
      replaceEffects: [createChain([0.65, 0.5], 25)],
    },
    level4: {
      replaceEffects: [createChain([0.65, 0.5], 32)],
    },
  },
  branches: {
    A: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.arc_cannon.A
          .presentation,
      level5: {
        replaceEffects: [createChain([0.9, 0.75, 0.4], 32)],
      },
      level6: {
        replaceEffects: [createChain([1.15, 1, 0.8], 32)],
      },
      level7: {
        cooldownSeconds: 3.6,
        replaceEffects: [
          createChain([1.15, 1, 0.8, 0.65], 32),
        ],
      },
      level8: {
        cooldownSeconds: 3.4,
        replaceEffects: [
          createChain([1.25, 1.1, 0.9, 0.75], 45),
        ],
      },
    },
    B: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.arc_cannon.B
          .presentation,
      level5: {
        addEffects: [createMissingTargetDamage(1.55 * 0.3)],
      },
      level6: {
        replaceEffects: [
          createMissingTargetDamage(1.55 * 0.4),
        ],
      },
      level7: {
        conditionalCast: {
          castSeconds: 0.7,
          condition: {
            type: 'available_chain_targets_below',
            count: 1,
            maximumTargets: 2,
            searchRadius: 32,
          },
        },
      },
      level8: {
        replaceEffects: [
          createMissingTargetDamage(1.55 * 0.45),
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
          damageMultiplier: 1.55 * 1.9 * 0.2,
        }],
      },
    },
    C: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.arc_cannon.C
          .presentation,
      level5: {
        addEffects: [createParalysis(-0.15)],
      },
      level6: {
        replaceEffects: [createParalysis(-0.2)],
      },
      level7: {
        addEffects: [createStun(0.8)],
      },
      level8: {
        replaceEffects: [
          createParalysis(-0.25),
          createStun(1.2),
        ],
      },
    },
  },
} as const satisfies ActiveSkillDefinition
