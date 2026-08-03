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
      createMark({
        damage: 0.3,
        duration: 4,
        vulnerability: null,
      }),
      createDamage(0.9),
    ],
  },
  fixedUpgrades: {
    level2: {
      castSeconds: 0.3,
      replaceEffects: [
        createDamage(1.5),
        createMark({
          damage: 0.55,
          duration: 4,
          vulnerability: null,
        }),
      ],
    },
    level3: {
      replaceEffects: [
        createDamage(2.2),
        createMark({
          damage: 0.8,
          duration: 5,
          vulnerability: 0.15,
          vulnerabilitySeconds: 4,
        }),
      ],
    },
    level4: {
      replaceEffects: [
        createDamage(3.2),
        createMark({
          damage: 1.1,
          duration: 6,
          vulnerability: 0.2,
          vulnerabilitySeconds: 4,
        }),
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
        replaceEffects: [
          createDamage(4.5),
          createMark({
            damage: 1.5,
            duration: 6,
            vulnerability: 0.25,
            vulnerabilitySeconds: 4,
          }),
        ],
      },
      level6: {
        cooldownSeconds: 4,
        replaceEffects: [createDamage(7)],
      },
      level7: {
        cooldownSeconds: 3,
        replaceEffects: [
          createDamage(10),
          createMark({
            damage: 2.4,
            duration: 7,
            vulnerability: 0.35,
            vulnerabilitySeconds: 5,
          }),
        ],
      },
      level8: {
        cooldownSeconds: 2,
        replaceEffects: [
          createDamage(15),
          createMark({
            charges: 4,
            damage: 3.5,
            duration: 8,
            vulnerability: 0.5,
            vulnerabilitySeconds: 6,
          }),
        ],
      },
    },
    B: {
      presentation: presentation(
        '戰術輪替',
        '讓參與集火的其他隊友取得主動技能進度。',
      ),
      level5: {
        replaceEffects: [
          createDamage(4.5),
          createMark({
            damage: 1.3,
            duration: 6,
            progress: 0.15,
            vulnerability: 0.2,
          }),
        ],
      },
      level6: {
        cooldownSeconds: 4,
        replaceEffects: [
          createDamage(7),
          createMark({
            damage: 1.8,
            duration: 6,
            progress: 0.25,
            vulnerability: 0.25,
          }),
        ],
      },
      level7: {
        cooldownSeconds: 3,
        replaceEffects: [
          createDamage(10),
          createMark({
            damage: 2.5,
            duration: 7,
            progress: 0.4,
            vulnerability: 0.35,
          }),
        ],
      },
      level8: {
        cooldownSeconds: 2,
        replaceEffects: [
          createDamage(15),
          createMark({
            charges: 4,
            damage: 3.5,
            duration: 8,
            progress: 0.7,
            vulnerability: 0.5,
          }),
        ],
      },
    },
    C: {
      presentation: presentation(
        '追跡標記',
        '敵人死亡時將未消耗的集火價值轉移到附近敵人。',
      ),
      level5: {
        cooldownSeconds: 4,
        replaceEffects: [
          createDamage(6),
          createMark({
            damage: 2,
            duration: 6,
            vulnerability: 0.25,
            transfers: 1,
            transferDistance: 45,
            transferDuration: 5,
          }),
        ],
      },
      level6: {
        cooldownSeconds: 3.2,
        replaceEffects: [
          createDamage(8),
          createMark({
            damage: 2.5,
            duration: 7,
            vulnerability: 0.3,
            transfers: 2,
            transferDistance: 60,
            transferDuration: 6,
            restoreCharges: 1,
          }),
        ],
      },
      level7: {
        cooldownSeconds: 2.5,
        replaceEffects: [
          createDamage(11),
          createMark({
            damage: 3.3,
            duration: 8,
            vulnerability: 0.4,
            transfers: 3,
            transferDistance: 70,
            transferDuration: 7,
            restoreCharges: 2,
          }),
        ],
      },
      level8: {
        cooldownSeconds: 1.8,
        replaceEffects: [
          createDamage(16),
          createMark({
            damage: 4.5,
            duration: 9,
            vulnerability: 0.5,
            transfers: 5,
            transferDistance: 85,
            transferDuration: 8,
            restoreCharges: 2,
          }),
        ],
      },
    },
  },
} as const satisfies ActiveSkillDefinition
