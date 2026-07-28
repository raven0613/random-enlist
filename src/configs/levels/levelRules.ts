import type {
  ExpeditionAbilityConfig,
  LevelDifficultyConfig,
  LevelRulesConfig,
} from '../../service/levels/levelTypes.ts'

export const LEVEL_RULES = {
  rulesVersion: 'round-level-v1',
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
    baseStatMultiplier: 0.76,
    depthStatMultiplier: 0.035,
    ordinarySkillLevel: 1,
    eliteSkillLevel: 2,
    bossSkillLevel: 2,
  },
  medium: {
    id: 'medium',
    warningLabel: 'Ⅱ・中',
    baseStatMultiplier: 0.94,
    depthStatMultiplier: 0.04,
    ordinarySkillLevel: 2,
    eliteSkillLevel: 3,
    bossSkillLevel: 3,
  },
  high: {
    id: 'high',
    warningLabel: 'Ⅲ・高',
    baseStatMultiplier: 1.08,
    depthStatMultiplier: 0.045,
    ordinarySkillLevel: 3,
    eliteSkillLevel: 4,
    bossSkillLevel: 4,
  },
  final: {
    id: 'final',
    warningLabel: '最終任務',
    baseStatMultiplier: 1.18,
    depthStatMultiplier: 0.04,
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
