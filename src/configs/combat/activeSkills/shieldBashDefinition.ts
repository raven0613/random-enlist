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

const SELECTED_TARGET = {
  type: 'selected_target',
} as const

function createDamage(
  damageMultiplier: number,
  scalings?: Extract<
    ActiveSkillEffectDefinition,
    { readonly type: 'damage' }
  >['scalings'],
  afterSkillDamage = false,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'shield_bash_damage',
    trigger: afterSkillDamage
      ? 'after_skill_damage'
      : 'cast_complete',
    target: SELECTED_TARGET,
    type: 'damage',
    damageMultiplier,
    ...(scalings ? { scalings } : {}),
  }
}

function createKnockback(
  distance: number,
  collisionDamageMultiplier?: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'shield_bash_knockback',
    trigger: 'cast_complete',
    target: SELECTED_TARGET,
    type: 'forced_displacement',
    direction: 'away_from_source',
    distance,
    ...(collisionDamageMultiplier === undefined
      ? {}
      : {
          collisionDamage: {
            damageMultiplier: collisionDamageMultiplier,
            maximumCollisions: 1,
          },
        }),
  }
}

function createShield(
  amountMultiplier: number,
  target: ActiveSkillEffectDefinition['target'],
): ActiveSkillEffectDefinition {
  return {
    effectId: 'shield_bash_shield',
    trigger: 'cast_complete',
    target,
    type: 'apply_status',
    status: {
      statusId: 'shield_bash_shield',
      tags: ['buff'],
      durationSeconds: 4,
      maximumStacks: 1,
      stackingGroup: 'shield_bash_shield',
      stackingScope: 'per_source_target',
      stackingPolicy: 'replace',
      sourceDeathPolicy: 'persist',
      payload: {
        type: 'shield',
        amountMultiplier,
        scalingAttribute: 'defense',
      },
    },
  }
}

function createGuardianReduction(
  ratio: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'shield_bash_guardian_reduction',
    trigger: 'cast_complete',
    target: {
      type: 'lowest_health_ally',
      excludeSource: true,
      fallbackToSource: false,
    },
    type: 'apply_status',
    status: {
      statusId: 'shield_bash_guardian_reduction',
      tags: ['buff'],
      durationSeconds: 4,
      maximumStacks: 1,
      stackingGroup: 'shield_bash_guardian_reduction',
      stackingScope: 'per_source_target',
      stackingPolicy: 'highest',
      sourceDeathPolicy: 'persist',
      payload: {
        type: 'attribute_modifier',
        attribute: 'damage_taken',
        layer: 'shield_bash_guardian_reduction',
        operation: 'highest',
        ratio,
      },
    },
  }
}

function createPathDamage(
  damageMultiplier: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'shield_bash_path_damage',
    trigger: 'cast_complete',
    target: {
      type: 'enemies_between_source_and_selected_target',
    },
    type: 'damage',
    damageMultiplier,
  }
}

const STANDARD_TARGETING = {
  castRangeRatio: 0.45,
  priority: TARGET_PRIORITIES.nearestEnemy,
  lockStrategy: TARGET_LOCK_STRATEGIES.perAction,
} as const

export const SHIELD_BASH_DEFINITION = {
  id: 'shield_bash',
  displayName: '盾牌衝擊',
  iconId: 'shield_bash',
  base: {
    cooldownSeconds: 6,
    castSeconds: 0.4,
    targeting: STANDARD_TARGETING,
    controlAccumulation: {
      stun: 'continue',
      sleep: 'continue',
    },
    delivery: {
      type: 'instant',
    },
    effects: [
      {
        effectId: 'shield_bash_charge',
        trigger: 'cast_complete',
        target: SELECTED_TARGET,
        type: 'move_source_to_target',
      },
      createDamage(1.2),
      createKnockback(10),
    ],
  },
  fixedUpgrades: {
    level2: {
      replaceEffects: [createDamage(1.5)],
    },
    level3: {
      addEffects: [
        createShield(1, { type: 'source' }),
      ],
    },
    level4: {
      replaceEffects: [createKnockback(16)],
    },
  },
  branches: {
    A: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.shield_bash.A
          .presentation,
      level5: {
        replaceEffects: [
          createDamage(2),
          createKnockback(22),
        ],
      },
      level6: {
        replaceEffects: [createDamage(2.35)],
      },
      level7: {
        replaceEffects: [createKnockback(22, 1)],
      },
      level8: {
        replaceEffects: [createKnockback(28, 1.35)],
      },
    },
    B: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.shield_bash.B
          .presentation,
      level5: {
        targeting: {
          ...STANDARD_TARGETING,
          priority:
            TARGET_PRIORITIES.enemyNearestLowestHealthAlly,
        },
        replaceEffects: [
          createShield(1.1, {
            type: 'source_and_lowest_other_ally',
          }),
        ],
      },
      level6: {
        replaceEffects: [
          createShield(1.5, {
            type: 'source_and_lowest_other_ally',
          }),
        ],
      },
      level7: {
        addEffects: [createGuardianReduction(-0.15)],
      },
      level8: {
        replaceEffects: [
          createShield(1.9, {
            type: 'source_and_lowest_other_ally',
          }),
          createGuardianReduction(-0.25),
        ],
      },
    },
    C: {
      presentation:
        ACTIVE_SKILL_BRANCH_DEFINITIONS.shield_bash.C
          .presentation,
      level5: {
        targeting: {
          ...STANDARD_TARGETING,
          priority: TARGET_PRIORITIES.mostEnemiesInPath,
        },
        replaceEffects: [
          createDamage(1.5, undefined, true),
        ],
        addEffects: [
          createPathDamage(0.7),
        ],
      },
      level6: {
        replaceEffects: [createPathDamage(0.95)],
      },
      level7: {
        replaceEffects: [
          createDamage(1.5, [{
            type: 'hit_count',
            multiplierPerHit: 0.2,
            maximumHits: 3,
          }], true),
        ],
      },
      level8: {
        targeting: {
          castRangeRatio: 0.65,
          priority: TARGET_PRIORITIES.mostEnemiesInPath,
          lockStrategy: TARGET_LOCK_STRATEGIES.perAction,
        },
        replaceEffects: [createPathDamage(1.15)],
      },
    },
  },
} as const satisfies ActiveSkillDefinition
