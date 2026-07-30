import type {
  EncounterConfig,
  EncounterEnemyStatMultipliers,
} from '../../configs/combat/encounterTypes.ts'
import type {
  MonsterConfig,
  MonsterChallengeRole,
  MonsterId,
} from '../../configs/combat/monsters.ts'
import type {
  RandomSource,
} from '../character/characterTypes.ts'

export type LevelDifficulty = 'low' | 'medium' | 'high' | 'final'
export type SideLevelDifficulty = Exclude<LevelDifficulty, 'final'>
export type LevelNodeType =
  | 'combat'
  | 'elite'
  | 'event'
  | 'treasure'
  | 'boss'

export interface LevelRulesConfig {
  readonly rulesVersion: string
  readonly sideStageCount: number
  readonly difficultyOrder: readonly SideLevelDifficulty[]
  readonly sideStageQuota:
    Readonly<Record<SideLevelDifficulty, number>>
  readonly finalStageUnlockBossCount: number
  readonly rewardChoiceCount: number
  readonly browserSelectionStorageKey: string
  readonly browserSelectionMaximumAttempts: number
}

export interface LevelDifficultyConfig {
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

export interface ExpeditionStatModifiers {
  readonly healthMultiplier?: number
  readonly attackMultiplier?: number
  readonly defenseMultiplier?: number
  readonly attacksPerSecondMultiplier?: number
}

export interface ExpeditionAbilityConfig {
  readonly id: string
  readonly displayName: string
  readonly description: string
  readonly statModifiers: ExpeditionStatModifiers
}

interface RouteNodeTemplateBase {
  readonly id: string
  readonly displayName: string
  readonly description: string
  readonly nextNodeIds: readonly string[]
}

export type RouteNodeTemplate =
  | (RouteNodeTemplateBase & {
      readonly type: 'event' | 'treasure'
    })
  | (RouteNodeTemplateBase & {
      readonly type: 'combat' | 'elite' | 'boss'
      readonly threatDepth: number
    })

export interface RouteTemplate {
  readonly id: string
  readonly difficulty: LevelDifficulty
  readonly entryNodeId: string
  readonly bossNodeId: string
  readonly nodes: readonly RouteNodeTemplate[]
}

export interface EncounterSlotConfig {
  readonly monsterIds: readonly MonsterId[]
  readonly positionRatio: number
}

export interface LevelEncounterTemplate {
  readonly id: string
  readonly displayName: string
  readonly allowedNodeTypes: readonly ('combat' | 'elite')[]
  readonly challengeTags: readonly MonsterChallengeRole[]
  readonly slots: readonly EncounterSlotConfig[]
}

export interface LevelStageBlueprint {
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

export interface FinalMissionConfig {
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

export interface LevelContentConfig {
  readonly rules: LevelRulesConfig
  readonly difficultyModels:
    Readonly<Record<LevelDifficulty, LevelDifficultyConfig>>
  readonly expeditionAbilities: readonly ExpeditionAbilityConfig[]
  readonly challengeSolutions: Readonly<
    Record<MonsterChallengeRole, readonly string[]>
  >
  readonly routeTemplates: readonly RouteTemplate[]
  readonly encounterTemplates: readonly LevelEncounterTemplate[]
  readonly stageBlueprints: readonly LevelStageBlueprint[]
  readonly finalMission: FinalMissionConfig
}

interface GeneratedLevelNodeBase {
  readonly id: string
  readonly displayName: string
  readonly description: string
  readonly nextNodeIds: readonly string[]
}

export interface GeneratedNonCombatNode
  extends GeneratedLevelNodeBase {
  readonly type: 'event' | 'treasure'
}

export interface GeneratedCombatNode
  extends GeneratedLevelNodeBase {
  readonly type: 'combat' | 'elite' | 'boss'
  readonly encounterTemplateId: string | null
  readonly encounter: EncounterConfig
  readonly rewardOptionIds: readonly string[]
}

export type GeneratedLevelNode =
  | GeneratedNonCombatNode
  | GeneratedCombatNode

export interface GeneratedStage {
  readonly id: string
  readonly blueprintId: string
  readonly routeTemplateId: string
  readonly displayName: string
  readonly description: string
  readonly difficulty: LevelDifficulty
  readonly warningLabel: string
  readonly challengeTags: readonly MonsterChallengeRole[]
  readonly bossDisplayName: string
  readonly rewardLabel: string
  readonly completionMoney: number
  readonly entryNodeId: string
  readonly bossNodeId: string
  readonly nodes: readonly GeneratedLevelNode[]
}

export interface RoundLevelMap {
  readonly rulesVersion: string
  readonly finalMissionId: string
  readonly sideStages: readonly GeneratedStage[]
  readonly finalStage: GeneratedStage
}

export interface GeneratedEncounterRecord {
  readonly nodeId: string
  readonly encounterTemplateId: string
  readonly monsterIds: readonly string[]
  readonly rewardOptionIds: readonly string[]
}

export interface GeneratedStageRecord {
  readonly blueprintId: string
  readonly routeTemplateId: string
  readonly encounters: readonly GeneratedEncounterRecord[]
}

export interface RoundLevelMapRecord {
  readonly rulesVersion: string
  readonly sideStages: readonly GeneratedStageRecord[]
  readonly finalStage: GeneratedStageRecord
}

export interface StageExpedition {
  readonly stageId: string
  readonly currentNodeId: string | null
  readonly availableNodeIds: readonly string[]
  readonly completedNodeIds: readonly string[]
  readonly abilityIds: readonly string[]
  readonly pendingRewardOptionIds: readonly string[]
}

export interface GenerateRoundLevelMapOptions {
  readonly content: LevelContentConfig
  readonly monsters: readonly MonsterConfig[]
  readonly randomSource: RandomSource
}

export interface LevelContentValidationSuccess {
  readonly ok: true
}

export interface LevelContentValidationFailure {
  readonly ok: false
  readonly errors: readonly string[]
}

export type LevelContentValidationResult =
  | LevelContentValidationSuccess
  | LevelContentValidationFailure
