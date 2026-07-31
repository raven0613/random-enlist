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
): ActiveSkillEffectDefinition {
  return {
    effectId: 'resonance_extension',
    trigger: 'after_skill_damage',
    target: { type: 'hit_targets' },
    type: 'extend_status_durations',
    seconds,
    maximumStatuses,
    minimumStatusCategories: 2,
  }
}

function createSlow(
  ratio: number,
  durationSeconds: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'resonance_slow',
    trigger: 'after_skill_damage',
    condition: {
      type: 'target_initial_status_category_count_at_least',
      count: 2,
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
): ActiveSkillEffectDefinition {
  return {
    effectId: 'resonance_stun',
    trigger: 'after_skill_damage',
    condition: {
      type: 'target_initial_status_category_count_at_least',
      count: 3,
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
      replaceEffects: [createDamage(1.25, 0.25, 3, 14)],
    },
    level3: {
      addEffects: [createExtension(0.8)],
    },
    level4: {
      targeting: TARGETING,
      replaceEffects: [createDamage(1.25, 0.3)],
    },
  },
  branches: {
    A: {
      presentation: presentation(
        '過載共振',
        '由隊伍建立多類負面狀態，再以高額範圍傷害收束。',
      ),
      level5: {
        replaceEffects: [createDamage(1.25, 0.4)],
      },
      level6: {
        replaceEffects: [createDamage(1.5, 0.4)],
      },
      level7: {
        replaceEffects: [createDamage(1.5, 0.4, 4)],
      },
      level8: {
        replaceEffects: [createDamage(1.5, 0.5, 4)],
      },
    },
    B: {
      presentation: presentation(
        '殘響共振',
        '補回即將流失的持續傷害與削弱時間。',
      ),
      level5: {
        replaceEffects: [createExtension(1.5)],
      },
      level6: {
        replaceEffects: [createDamage(1.25, 0.35)],
      },
      level7: {
        replaceEffects: [createExtension(1.5, 2)],
      },
      level8: {
        replaceEffects: [createExtension(2, 3)],
      },
    },
    C: {
      presentation: presentation(
        '失衡共振',
        '把既有負面狀態轉為範圍減速與短暫控制。',
      ),
      level5: {
        addEffects: [createSlow(0.2, 3)],
      },
      level6: {
        replaceEffects: [createDamage(1.45, 0.3)],
      },
      level7: {
        addEffects: [createStun(0.5)],
      },
      level8: {
        replaceEffects: [
          createSlow(0.3, 4),
          createStun(0.8),
        ],
      },
    },
  },
} as const satisfies ActiveSkillDefinition
