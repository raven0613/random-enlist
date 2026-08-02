import type {
  ExpeditionAbilityConfig,
} from '../../../service/levels/levelTypes.ts'
import type {
  LegacyLevelContentConfig,
  LegacyLevelDifficultyConfig,
} from '../../../service/levels/legacy/legacyLevelTypes.ts'

export const ROUND_LEVEL_V1_RULES = {
  rulesVersion: 'round-level-v1',
  sideStageCount: 6,
  difficultyOrder: ['low', 'medium', 'high'],
  sideStageQuota: { low: 2, medium: 2, high: 2 },
  finalStageUnlockBossCount: 3,
  rewardChoiceCount: 3,
  browserSelectionStorageKey:
    'random-enlist:previous-side-stage-selection',
  browserSelectionMaximumAttempts: 12,
} as const satisfies LegacyLevelContentConfig['rules']

function createDifficulty({
  base,
  boss,
  bossGuard,
  bossSkillLevel,
  depth,
  eliteBonus = { health: 0.08, attack: 0.08, defense: 0.08 },
  eliteSkillLevel,
  id,
  ordinarySkillLevel,
  warningLabel,
}: {
  readonly base: { health: number; attack: number; defense: number }
  readonly boss: { health: number; attack: number; defense: number }
  readonly bossGuard: { health: number; attack: number; defense: number }
  readonly bossSkillLevel: number
  readonly depth: { health: number; attack: number; defense: number }
  readonly eliteBonus?: { health: number; attack: number; defense: number }
  readonly eliteSkillLevel: number
  readonly id: LegacyLevelDifficultyConfig['id']
  readonly ordinarySkillLevel: number
  readonly warningLabel: string
}): LegacyLevelDifficultyConfig {
  return {
    id,
    warningLabel,
    baseStatMultipliers: base,
    depthStatMultipliers: depth,
    eliteStatBonuses: eliteBonus,
    bossStatMultipliers: boss,
    bossGuardStatMultipliers: bossGuard,
    ordinarySkillLevel,
    eliteSkillLevel,
    bossSkillLevel,
  }
}

export const ROUND_LEVEL_V1_DIFFICULTIES = {
  low: createDifficulty({
    id: 'low', warningLabel: 'Ⅰ・低',
    base: { health: 0.76, attack: 0.76, defense: 0.76 },
    depth: { health: 0.035, attack: 0.035, defense: 0.035 },
    boss: { health: 1, attack: 1, defense: 1 },
    bossGuard: { health: 1, attack: 1, defense: 1 },
    ordinarySkillLevel: 1, eliteSkillLevel: 2, bossSkillLevel: 2,
  }),
  medium: createDifficulty({
    id: 'medium', warningLabel: 'Ⅱ・中',
    base: { health: 0.94, attack: 0.94, defense: 0.94 },
    depth: { health: 0.04, attack: 0.04, defense: 0.04 },
    boss: { health: 1, attack: 1, defense: 1 },
    bossGuard: { health: 1, attack: 1, defense: 1 },
    ordinarySkillLevel: 2, eliteSkillLevel: 3, bossSkillLevel: 3,
  }),
  high: createDifficulty({
    id: 'high', warningLabel: 'Ⅲ・高',
    base: { health: 1.08, attack: 1.08, defense: 1.08 },
    depth: { health: 0.045, attack: 0.045, defense: 0.045 },
    boss: { health: 1, attack: 1, defense: 1 },
    bossGuard: { health: 1, attack: 1, defense: 1 },
    ordinarySkillLevel: 3, eliteSkillLevel: 4, bossSkillLevel: 4,
  }),
  final: createDifficulty({
    id: 'final', warningLabel: '最終任務',
    base: { health: 1.18, attack: 1.06, defense: 1.09 },
    depth: { health: 0.02, attack: 0.02, defense: 0.01 },
    eliteBonus: { health: 0.06, attack: 0.04, defense: 0.03 },
    boss: { health: 0.82, attack: 0.66, defense: 0.8 },
    bossGuard: { health: 0.54, attack: 0.47, defense: 0.6 },
    ordinarySkillLevel: 3, eliteSkillLevel: 4, bossSkillLevel: 4,
  }),
} as const satisfies LegacyLevelContentConfig['difficultyModels']

export const ROUND_LEVEL_V1_EXPEDITION_ABILITIES = [
  {
    id: 'relentless_assault',
    displayName: '連戰氣勢',
    description: '本次遠征全隊攻擊提高 9%。',
    statModifiers: { attackMultiplier: 1.09 },
  },
  {
    id: 'reinforced_armor',
    displayName: '補強護甲',
    description: '本次遠征全隊防禦提高 12%。',
    statModifiers: { defenseMultiplier: 1.12 },
  },
  {
    id: 'field_rations',
    displayName: '野戰口糧',
    description: '本次遠征全隊生命提高 14%。',
    statModifiers: { healthMultiplier: 1.14 },
  },
  {
    id: 'quickened_drill',
    displayName: '迅捷操演',
    description: '本次遠征全隊攻擊速度提高 7%。',
    statModifiers: { attacksPerSecondMultiplier: 1.07 },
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
