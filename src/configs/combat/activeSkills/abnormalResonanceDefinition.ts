import {
  TARGET_LOCK_STRATEGIES,
  TARGET_PRIORITIES,
} from '../targeting.ts'
import type {
  ActiveSkillBranchDefinition,
  ActiveSkillDefinition,
  ActiveSkillEffectDefinition,
} from './activeSkillTypes.ts'

function area(radius: number) {
  return {
    type: 'nearby_enemies',
    center: 'selected_target',
    radius,
    distanceMeasurement: 'centers',
  } as const
}

function createDamage(
  base: number,
  perCategory: number,
  maximumCategories = 3,
  radius = 16,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'resonance_damage',
    trigger: 'cast_complete',
    target: area(radius),
    type: 'damage',
    damageMultiplier: base,
    scalings: [{
      type: 'target_status_categories',
      multiplierPerCategory: perCategory,
      maximumCategories,
    }],
  }
}

function createExtension(
  seconds: number,
  maximumStatuses = 1,
  minimumStatusCategories = 2,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'resonance_extension',
    trigger: 'after_skill_damage',
    target: { type: 'hit_targets' },
    type: 'extend_status_durations',
    seconds,
    maximumStatuses,
    minimumStatusCategories,
  }
}

function createSlow(
  ratio: number,
  durationSeconds: number,
  requiredCategories = 2,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'resonance_slow',
    trigger: 'after_skill_damage',
    condition: {
      type: 'target_initial_status_category_count_at_least',
      count: requiredCategories,
    },
    target: { type: 'hit_targets' },
    type: 'apply_status',
    status: {
      statusId: 'resonance_slow',
      tags: ['debuff'],
      durationSeconds,
      maximumStacks: 1,
      stackingGroup: 'resonance_slow',
      stackingScope: 'global',
      stackingPolicy: 'highest',
      sourceDeathPolicy: 'persist',
      payload: {
        type: 'attribute_modifier',
        attribute: 'movement_speed',
        layer: 'resonance_slow',
        operation: 'highest',
        ratio: -ratio,
      },
    },
  }
}

function createStun(
  durationSeconds: number,
  requiredCategories = 3,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'resonance_stun',
    trigger: 'after_skill_damage',
    condition: {
      type: 'target_initial_status_category_count_at_least',
      count: requiredCategories,
    },
    target: { type: 'hit_targets' },
    type: 'apply_status',
    status: {
      statusId: 'resonance_stun',
      tags: ['control', 'debuff'],
      durationSeconds,
      maximumStacks: 1,
      stackingGroup: 'resonance_stun',
      stackingScope: 'global',
      stackingPolicy: 'independent',
      sourceDeathPolicy: 'persist',
      payload: {
        type: 'control',
        controlType: 'stun',
      },
    },
  }
}

function presentation(
  displayName: string,
  finalDescription: string,
): ActiveSkillBranchDefinition['presentation'] {
  return {
    displayName,
    level5Description: finalDescription,
    level6Description: finalDescription,
    level7Description: finalDescription,
    level8Description: finalDescription,
    finalDescription,
  }
}

const TARGETING = {
  castRangeRatio: 0.7,
  priority: TARGET_PRIORITIES.highestPredictedStatusArea,
  lockStrategy: TARGET_LOCK_STRATEGIES.perAction,
  areaTargetRadius: 16,
} as const

export const ABNORMAL_RESONANCE_DEFINITION = {
  id: 'abnormal_resonance',
  displayName: '異常共振',
  iconId: 'abnormal_resonance',
  base: {
    cooldownSeconds: 5.5,
    castSeconds: 0.8,
    targeting: {
      ...TARGETING,
      areaTargetRadius: 14,
    },
    controlAccumulation: {
      stun: 'continue',
      sleep: 'continue',
    },
    delivery: { type: 'instant' },
    effects: [createDamage(1.05, 0.25, 3, 14)],
  },
  fixedUpgrades: {
    level2: {
      replaceEffects: [createDamage(2, 0.4, 3, 16)],
    },
    level3: {
      replaceEffects: [createDamage(3, 0.55, 3, 18)],
      addEffects: [createExtension(1.5, 2, 1)],
    },
    level4: {
      targeting: {
        ...TARGETING,
        areaTargetRadius: 22,
      },
      replaceEffects: [createDamage(4.5, 0.7, 3, 22)],
    },
  },
  branches: {
    A: {
      presentation: presentation(
        '過載共振',
        '由隊伍建立多類負面狀態，再以高額範圍傷害收束。',
      ),
      level5: {
        replaceEffects: [createDamage(6.5, 0.9, 3, 24)],
      },
      level6: {
        cooldownSeconds: 4.5,
        replaceEffects: [createDamage(9, 1.1, 3, 26)],
      },
      level7: {
        cooldownSeconds: 3.5,
        replaceEffects: [createDamage(13, 1.4, 4, 28)],
      },
      level8: {
        cooldownSeconds: 2.5,
        replaceEffects: [createDamage(19, 1.8, 4, 32)],
      },
    },
    B: {
      presentation: presentation(
        '殘響共振',
        '補回即將流失的持續傷害與削弱時間。',
      ),
      level5: {
        replaceEffects: [
          createDamage(6, 0.8, 3, 24),
          createExtension(2, 2, 1),
        ],
      },
      level6: {
        cooldownSeconds: 4.5,
        replaceEffects: [
          createDamage(8.5, 1, 3, 26),
          createExtension(3, 3, 1),
        ],
      },
      level7: {
        cooldownSeconds: 3.5,
        replaceEffects: [
          createDamage(12, 1.2, 4, 28),
          createExtension(4, 4, 1),
        ],
      },
      level8: {
        cooldownSeconds: 2.5,
        replaceEffects: [
          createDamage(18, 1.6, 4, 32),
          createExtension(6, 5, 1),
        ],
      },
    },
    C: {
      presentation: presentation(
        '失衡共振',
        '把既有負面狀態轉為範圍減速與短暫控制。',
      ),
      level5: {
        replaceEffects: [createDamage(6, 0.8, 3, 24)],
        addEffects: [createSlow(0.3, 4, 1)],
      },
      level6: {
        cooldownSeconds: 4.5,
        replaceEffects: [
          createDamage(8.5, 1, 3, 26),
          createSlow(0.4, 5, 1),
        ],
      },
      level7: {
        cooldownSeconds: 3.5,
        replaceEffects: [createDamage(12, 1.2, 4, 28)],
        addEffects: [createStun(1.2, 2)],
      },
      level8: {
        cooldownSeconds: 2.5,
        replaceEffects: [
          createDamage(18, 1.6, 4, 32),
          createSlow(0.55, 6, 1),
          createStun(2, 2),
        ],
      },
    },
  },
} as const satisfies ActiveSkillDefinition
