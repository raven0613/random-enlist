import {
  TARGET_LOCK_STRATEGIES,
  TARGET_PRIORITIES,
} from '../targeting.ts'
import type {
  ActiveSkillBranchDefinition,
  ActiveSkillDefinition,
  ActiveSkillEffectDefinition,
} from './activeSkillTypes.ts'

const HIT_TARGETS = { type: 'hit_targets' } as const

function createDamage(
  damageMultiplier: number,
): ActiveSkillEffectDefinition {
  return {
    effectId: 'tactical_mark_damage',
    trigger: 'projectile_hit',
    target: HIT_TARGETS,
    type: 'damage',
    damageMultiplier,
  }
}

interface MarkOptions {
  readonly charges?: number
  readonly damage?: number
  readonly duration?: number
  readonly progress?: number
  readonly vulnerability?: number | null
  readonly vulnerabilitySeconds?: number
  readonly transfers?: number
  readonly transferDistance?: number
  readonly transferDuration?: number
  readonly restoreCharges?: number
}

function createMark({
  charges = 3,
  damage = 0.38,
  duration = 5,
  progress,
  vulnerability = 0.06,
  vulnerabilitySeconds = 3,
  transfers,
  transferDistance,
  transferDuration,
  restoreCharges,
}: MarkOptions): ActiveSkillEffectDefinition {
  return {
    effectId: 'tactical_mark_status',
    trigger: 'projectile_hit',
    target: HIT_TARGETS,
    type: 'apply_status',
    status: {
      statusId: 'tactical_mark',
      tags: ['debuff'],
      durationSeconds: duration,
      maximumStacks: charges,
      stackingGroup: 'tactical_mark',
      stackingScope: 'per_source_target',
      stackingPolicy: 'replace',
      sourceDeathPolicy: 'persist',
      payload: {
        type: 'cooperative_mark',
        damageMultiplierPerCharge: damage,
        completionVulnerabilityRatio:
          vulnerability ?? undefined,
        completionVulnerabilitySeconds: vulnerabilitySeconds,
        completionVulnerabilityStatusId:
          vulnerability === null
            ? undefined
            : 'tactical_mark_vulnerability',
        consumerProgressRatio: progress,
        maximumTransfers: transfers,
        transferMaximumDistance: transferDistance,
        transferDurationSeconds: transferDuration,
        restoredChargesPerTransfer: restoreCharges,
        maximumRestoredCharges: restoreCharges ? 3 : undefined,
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

export const TACTICAL_MARK_DEFINITION = {
  id: 'tactical_mark',
  displayName: '戰術標記',
  iconId: 'tactical_mark',
  base: {
    cooldownSeconds: 5,
    castSeconds: 0.6,
    targeting: {
      castRangeRatio: 0.7,
      priority: TARGET_PRIORITIES.nearestEnemy,
      lockStrategy: TARGET_LOCK_STRATEGIES.perAction,
    },
    controlAccumulation: {
      stun: 'continue',
      sleep: 'continue',
    },
    delivery: {
      type: 'projectile',
      speed: 65,
      collisionWidth: 1,
      maximumDistance: 70,
      maximumLifetimeSeconds: 2,
      interception: 'first_valid_unit',
    },
    effects: [
      createDamage(0.9),
      createMark({
        damage: 0.3,
        duration: 4,
        vulnerability: null,
      }),
    ],
  },
  fixedUpgrades: {
    level2: {
      replaceEffects: [createMark({
        duration: 4,
        vulnerability: null,
      })],
    },
    level3: {
      replaceEffects: [createMark({ duration: 4 })],
    },
    level4: {
      replaceEffects: [
        createDamage(1.2),
        createMark({}),
      ],
    },
  },
  branches: {
    A: {
      presentation: presentation(
        '精準圍攻',
        '提高標記追加傷害與全員完成集火後的增傷窗口。',
      ),
      level5: {
        replaceEffects: [createMark({
          damage: 0.48,
          vulnerability: 0.08,
        })],
      },
      level6: {
        replaceEffects: [createDamage(1.45)],
      },
      level7: {
        replaceEffects: [createMark({
          damage: 0.58,
          vulnerability: 0.08,
        })],
      },
      level8: {
        replaceEffects: [createMark({
          charges: 4,
          damage: 0.58,
          vulnerability: 0.1,
          vulnerabilitySeconds: 4,
        })],
      },
    },
    B: {
      presentation: presentation(
        '戰術輪替',
        '讓參與集火的其他隊友取得主動技能進度。',
      ),
      level5: {
        replaceEffects: [createMark({ progress: 0.04 })],
      },
      level6: {
        replaceEffects: [createMark({
          damage: 0.45,
          progress: 0.04,
        })],
      },
      level7: {
        replaceEffects: [createMark({
          damage: 0.45,
          progress: 0.06,
        })],
      },
      level8: {
        replaceEffects: [createMark({
          charges: 4,
          damage: 0.45,
          duration: 6,
          progress: 0.06,
        })],
      },
    },
    C: {
      presentation: presentation(
        '追跡標記',
        '敵人死亡時將未消耗的集火價值轉移到附近敵人。',
      ),
      level5: {
        replaceEffects: [createMark({
          transfers: 1,
          transferDistance: 32,
          transferDuration: 4,
        })],
      },
      level6: {
        replaceEffects: [createMark({
          transfers: 1,
          transferDistance: 45,
          transferDuration: 5,
        })],
      },
      level7: {
        replaceEffects: [
          createDamage(1.45),
          createMark({
            transfers: 1,
            transferDistance: 45,
            transferDuration: 5,
            restoreCharges: 1,
          }),
        ],
      },
      level8: {
        replaceEffects: [createMark({
          transfers: 2,
          transferDistance: 45,
          transferDuration: 5,
          restoreCharges: 1,
        })],
      },
    },
  },
} as const satisfies ActiveSkillDefinition
