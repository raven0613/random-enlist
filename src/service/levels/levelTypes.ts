import type {
  EncounterConfig,
  EncounterEnemyStatMultipliers,
} from '../../configs/combat/encounterTypes.ts'
import type {
  MonsterConfig,
  MonsterChallengeRole,
  MonsterGrowthProfile,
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
export type RewardableLevelNodeType = Exclude<
  LevelNodeType,
  'boss'
>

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
  readonly growthProfiles: Readonly<Record<
    Exclude<MonsterGrowthProfile, 'boss'>,
    LevelGrowthProfileConfig
  >>
  readonly bossStatMultipliers: EncounterEnemyStatMultipliers
  readonly bossGuardStatMultipliers: EncounterEnemyStatMultipliers
  readonly ordinarySkillLevel: number
  readonly eliteSkillLevel: number
  readonly bossSkillLevel: number
}

export interface ExpeditionRewardConfig {
  readonly defeatSalvageRate: number
  readonly nodeLootMoney: Readonly<Record<
    LevelDifficulty,
    Readonly<Record<RewardableLevelNodeType, number>>
  >>
}

export interface LevelGrowthProfileConfig {
  readonly baseStatMultipliers: EncounterEnemyStatMultipliers
  readonly depthStatMultipliers: EncounterEnemyStatMultipliers
  readonly eliteStatBonuses: EncounterEnemyStatMultipliers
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
  readonly id: string
  readonly monsterIds: readonly MonsterId[]
  readonly positionRatio: number
  readonly required: boolean
  readonly inclusionChance: number
  readonly rank: 'ordinary' | 'elite' | 'boss' | 'boss_guard'
}

export interface EncounterWaveTemplate {
  readonly id: string
  readonly arrivalTimeSeconds: number
  readonly slots: readonly EncounterSlotConfig[]
}

export interface LevelEncounterTemplate {
  readonly id: string
  readonly displayName: string
  readonly challengeTags: readonly MonsterChallengeRole[]
  readonly waves: readonly EncounterWaveTemplate[]
}

export interface StageNodeEncounterConfig {
  readonly nodeId: string
  readonly encounterTemplateId: string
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
  readonly nodeEncounters: readonly StageNodeEncounterConfig[]
}

export interface FinalMissionConfig {
  readonly id: string
  readonly displayName: string
  readonly description: string
  readonly stageDisplayName: string
  readonly stageDescription: string
  readonly routeTemplateId: string
  readonly nodeEncounters: readonly StageNodeEncounterConfig[]
  readonly challengeTags: readonly MonsterChallengeRole[]
  readonly completionMoney: number
}

export interface LevelContentConfig {
  readonly rules: LevelRulesConfig
  readonly expeditionRewards: ExpeditionRewardConfig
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
  readonly encounterTemplateId: string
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
  readonly waves: readonly GeneratedEncounterWaveRecord[]
  readonly rewardOptionIds: readonly string[]
}

export interface GeneratedEncounterWaveRecord {
  readonly waveId: string
  readonly slots: readonly GeneratedEncounterSlotRecord[]
}

export interface GeneratedEncounterSlotRecord {
  readonly slotId: string
  readonly monsterId: string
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
  readonly pendingLootMoney: number
}

export type ExpeditionBattleSettlement =
  | {
      readonly kind: 'node_victory'
      readonly nodeLootMoney: number
      readonly pendingLootMoney: number
    }
  | {
      readonly kind: 'boss_victory'
      readonly pendingLootMoney: number
      readonly returnedMoney: number
      readonly completionMoney: number
    }
  | {
      readonly kind: 'defeat'
      readonly pendingLootMoney: number
      readonly salvageRate: number
      readonly returnedMoney: number
      readonly lostMoney: number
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
