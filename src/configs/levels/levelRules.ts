import type {
  ExpeditionAbilityConfig,
  LevelDifficultyConfig,
  LevelRulesConfig,
} from '../../service/levels/levelTypes.ts'

export const LEVEL_RULES = {
  rulesVersion: 'round-level-v2',
  sideStageCount: 6,
  difficultyOrder: ['low', 'medium', 'high'],
  sideStageQuota: {
    low: 2,
    medium: 2,
    high: 2,
  },
  finalStageUnlockBossCount: 3,
  rewardChoiceCount: 3,
  browserSelectionStorageKey:
    'random-enlist:previous-side-stage-selection',
  browserSelectionMaximumAttempts: 12,
} as const satisfies LevelRulesConfig

export const LEVEL_DIFFICULTY_MODELS = {
  low: {
    id: 'low',
    warningLabel: 'Ⅰ・低',
    growthProfiles: {
      mook: {
        baseStatMultipliers: { health: 0.76, attack: 0.76, defense: 0.76 },
        depthStatMultipliers: { health: 0, attack: 0.018, defense: 0 },
        eliteStatBonuses: { health: 0.06, attack: 0.07, defense: 0.04 },
      },
      standard: {
        baseStatMultipliers: { health: 0.76, attack: 0.76, defense: 0.76 },
        depthStatMultipliers: { health: 0.03, attack: 0.035, defense: 0.025 },
        eliteStatBonuses: { health: 0.08, attack: 0.08, defense: 0.08 },
      },
      heavy: {
        baseStatMultipliers: { health: 0.76, attack: 0.76, defense: 0.76 },
        depthStatMultipliers: { health: 0.04, attack: 0.025, defense: 0.04 },
        eliteStatBonuses: { health: 0.12, attack: 0.06, defense: 0.1 },
      },
    },
    bossStatMultipliers: {
      health: 1,
      attack: 1,
      defense: 1,
    },
    bossGuardStatMultipliers: {
      health: 1,
      attack: 1,
      defense: 1,
    },
    ordinarySkillLevel: 1,
    eliteSkillLevel: 2,
    bossSkillLevel: 2,
  },
  medium: {
    id: 'medium',
    warningLabel: 'Ⅱ・中',
    growthProfiles: {
      mook: {
        baseStatMultipliers: { health: 0.94, attack: 0.94, defense: 0.94 },
        depthStatMultipliers: { health: 0, attack: 0.016, defense: 0 },
        eliteStatBonuses: { health: 0.06, attack: 0.07, defense: 0.04 },
      },
      standard: {
        baseStatMultipliers: { health: 0.94, attack: 0.94, defense: 0.94 },
        depthStatMultipliers: { health: 0.032, attack: 0.035, defense: 0.025 },
        eliteStatBonuses: { health: 0.08, attack: 0.08, defense: 0.08 },
      },
      heavy: {
        baseStatMultipliers: { health: 0.94, attack: 0.94, defense: 0.94 },
        depthStatMultipliers: { health: 0.045, attack: 0.026, defense: 0.04 },
        eliteStatBonuses: { health: 0.12, attack: 0.06, defense: 0.1 },
      },
    },
    bossStatMultipliers: {
      health: 1,
      attack: 1,
      defense: 1,
    },
    bossGuardStatMultipliers: {
      health: 1,
      attack: 1,
      defense: 1,
    },
    ordinarySkillLevel: 2,
    eliteSkillLevel: 3,
    bossSkillLevel: 3,
  },
  high: {
    id: 'high',
    warningLabel: 'Ⅲ・高',
    growthProfiles: {
      mook: {
        baseStatMultipliers: { health: 1.08, attack: 1.08, defense: 1.08 },
        depthStatMultipliers: { health: 0, attack: 0.014, defense: 0 },
        eliteStatBonuses: { health: 0.06, attack: 0.07, defense: 0.04 },
      },
      standard: {
        baseStatMultipliers: { health: 1.08, attack: 1.08, defense: 1.08 },
        depthStatMultipliers: { health: 0.032, attack: 0.034, defense: 0.024 },
        eliteStatBonuses: { health: 0.08, attack: 0.08, defense: 0.08 },
      },
      heavy: {
        baseStatMultipliers: { health: 1.08, attack: 1.08, defense: 1.08 },
        depthStatMultipliers: { health: 0.044, attack: 0.024, defense: 0.038 },
        eliteStatBonuses: { health: 0.12, attack: 0.06, defense: 0.1 },
      },
    },
    bossStatMultipliers: {
      health: 1,
      attack: 1,
      defense: 1,
    },
    bossGuardStatMultipliers: {
      health: 1,
      attack: 1,
      defense: 1,
    },
    ordinarySkillLevel: 3,
    eliteSkillLevel: 4,
    bossSkillLevel: 4,
  },
  final: {
    id: 'final',
    warningLabel: '最終任務',
    growthProfiles: {
      mook: {
        baseStatMultipliers: { health: 1.18, attack: 1.06, defense: 1.09 },
        depthStatMultipliers: { health: 0, attack: 0.01, defense: 0 },
        eliteStatBonuses: { health: 0.05, attack: 0.05, defense: 0.03 },
      },
      standard: {
        baseStatMultipliers: { health: 1.18, attack: 1.06, defense: 1.09 },
        depthStatMultipliers: { health: 0.018, attack: 0.018, defense: 0.01 },
        eliteStatBonuses: { health: 0.06, attack: 0.04, defense: 0.03 },
      },
      heavy: {
        baseStatMultipliers: { health: 1.18, attack: 1.06, defense: 1.09 },
        depthStatMultipliers: { health: 0.025, attack: 0.014, defense: 0.018 },
        eliteStatBonuses: { health: 0.09, attack: 0.04, defense: 0.07 },
      },
    },
    bossStatMultipliers: {
      health: 0.74,
      attack: 0.66,
      defense: 0.74,
    },
    bossGuardStatMultipliers: {
      health: 0.28,
      attack: 0.2,
      defense: 0.32,
    },
    ordinarySkillLevel: 3,
    eliteSkillLevel: 4,
    bossSkillLevel: 4,
  },
} as const satisfies Readonly<
  Record<string, LevelDifficultyConfig>
>

export const EXPEDITION_ABILITIES = [
  {
    id: 'relentless_assault',
    displayName: '連戰氣勢',
    description: '本次遠征全隊攻擊提高 9%。',
    statModifiers: {
      attackMultiplier: 1.09,
    },
  },
  {
    id: 'reinforced_armor',
    displayName: '補強護甲',
    description: '本次遠征全隊防禦提高 12%。',
    statModifiers: {
      defenseMultiplier: 1.12,
    },
  },
  {
    id: 'field_rations',
    displayName: '野戰口糧',
    description: '本次遠征全隊生命提高 14%。',
    statModifiers: {
      healthMultiplier: 1.14,
    },
  },
  {
    id: 'quickened_drill',
    displayName: '迅捷操演',
    description: '本次遠征全隊攻擊速度提高 7%。',
    statModifiers: {
      attacksPerSecondMultiplier: 1.07,
    },
  },
  {
    id: 'vanguard_oath',
    displayName: '先鋒誓約',
    description: '本次遠征全隊生命與防禦各提高 7%。',
    statModifiers: {
      healthMultiplier: 1.07,
      defenseMultiplier: 1.07,
    },
  },
  {
    id: 'finishing_rhythm',
    displayName: '終結節奏',
    description: '本次遠征全隊攻擊與攻擊速度各提高 5%。',
    statModifiers: {
      attackMultiplier: 1.05,
      attacksPerSecondMultiplier: 1.05,
    },
  },
] as const satisfies readonly ExpeditionAbilityConfig[]
