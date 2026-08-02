import type {
  EncounterEnemyStatMultipliers,
} from '../../../configs/combat/encounterTypes.ts'
import type {
  MonsterChallengeRole,
  MonsterId,
} from '../../../configs/combat/monsters.ts'
import type {
  ExpeditionAbilityConfig,
  LevelContentConfig,
  LevelDifficulty,
  LevelRulesConfig,
  RouteTemplate,
  SideLevelDifficulty,
} from '../levelTypes.ts'

export interface LegacyLevelDifficultyConfig {
  readonly id: LevelDifficulty
  readonly warningLabel: string
  readonly baseStatMultipliers: EncounterEnemyStatMultipliers
  readonly depthStatMultipliers: EncounterEnemyStatMultipliers
  readonly eliteStatBonuses: EncounterEnemyStatMultipliers
  readonly bossStatMultipliers: EncounterEnemyStatMultipliers
  readonly bossGuardStatMultipliers: EncounterEnemyStatMultipliers
  readonly ordinarySkillLevel: number
  readonly eliteSkillLevel: number
  readonly bossSkillLevel: number
}

export interface LegacyEncounterSlotConfig {
  readonly monsterIds: readonly MonsterId[]
  readonly positionRatio: number
}

export interface LegacyLevelEncounterTemplate {
  readonly id: string
  readonly displayName: string
  readonly allowedNodeTypes: readonly ('combat' | 'elite')[]
  readonly challengeTags: readonly MonsterChallengeRole[]
  readonly slots: readonly LegacyEncounterSlotConfig[]
}

export interface LegacyLevelStageBlueprint {
  readonly id: string
  readonly displayName: string
  readonly description: string
  readonly difficulty: SideLevelDifficulty
  readonly challengeTags: readonly MonsterChallengeRole[]
  readonly rewardLabel: string
  readonly completionMoney: number
  readonly routeTemplateIds: readonly string[]
  readonly encounterTemplateIds: readonly string[]
  readonly bossMonsterId: MonsterId
  readonly bossGuardMonsterIds: readonly MonsterId[]
}

export interface LegacyFinalMissionConfig {
  readonly id: string
  readonly displayName: string
  readonly description: string
  readonly stageDisplayName: string
  readonly stageDescription: string
  readonly routeTemplateId: string
  readonly encounterTemplateIds: readonly string[]
  readonly challengeTags: readonly MonsterChallengeRole[]
  readonly completionMoney: number
  readonly bossMonsterId: MonsterId
  readonly bossGuardMonsterIds: readonly MonsterId[]
}

export interface LegacyLevelContentConfig {
  readonly rules: LevelRulesConfig & {
    readonly rulesVersion: 'round-level-v1'
  }
  readonly difficultyModels: Readonly<Record<
    LevelDifficulty,
    LegacyLevelDifficultyConfig
  >>
  readonly expeditionAbilities: readonly ExpeditionAbilityConfig[]
  readonly routeTemplates: readonly RouteTemplate[]
  readonly encounterTemplates: readonly LegacyLevelEncounterTemplate[]
  readonly stageBlueprints: readonly LegacyLevelStageBlueprint[]
  readonly finalMission: LegacyFinalMissionConfig
}

export type VersionedLevelContentConfig =
  | LevelContentConfig
  | LegacyLevelContentConfig

export function isLegacyLevelContent(
  content: VersionedLevelContentConfig,
): content is LegacyLevelContentConfig {
  return content.rules.rulesVersion === 'round-level-v1'
}
