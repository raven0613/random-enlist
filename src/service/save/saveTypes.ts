import type {
  ChampionChallengerSnapshot,
  ChampionSnapshot,
} from '../champion/championTypes.ts'
import type {
  CandidateCharacter,
  RosterCharacter,
  SkillProgress,
} from '../character/characterTypes.ts'
import type {
  BattleOutcome,
} from '../combat/battle/combatTypes.ts'
import type {
  FormationData,
  FormationSlot,
} from '../combat/formation/formationTypes.ts'
import type {
  EncounterConfig,
  EncounterEnemyConfig,
  EncounterEnemyStatMultipliers,
} from '../../configs/combat/encounterTypes.ts'
import type {
  DiscoveredSkill,
  RosterFusionSelection,
  FusionTargetSkillType,
} from '../fusion/fusionTypes.ts'
import type {
  GeneratedCombatNode,
  GeneratedNonCombatNode,
  GeneratedStage,
  RoundLevelMap,
} from '../levels/levelTypes.ts'

export const SAVE_DOCUMENT_FORMAT = 'random-enlist-save'
export const CURRENT_SAVE_SCHEMA_VERSION = 3

export type SavedCandidateCharacter =
  Omit<
    CandidateCharacter,
    | 'status'
    | 'recruitedAtRoundSeconds'
    | 'idleSinceRoundSeconds'
  >

export type SavedRecruitmentPhase =
  | {
      readonly status: 'closed'
    }
  | {
      readonly status: 'choosing_candidate'
      readonly batch: {
        readonly candidates: readonly SavedCandidateCharacter[]
      }
    }
  | {
      readonly status: 'choosing_replacement'
      readonly batch: {
        readonly candidates: readonly SavedCandidateCharacter[]
      }
      readonly selectedCandidateId: string
    }

export type SavedFormationSlot =
  Omit<FormationSlot, 'slotId'>

export type SavedFormationData =
  Omit<FormationData, 'slots'> & {
    readonly slots: readonly SavedFormationSlot[]
  }

export type SavedEncounterEnemy =
  Omit<
    EncounterEnemyConfig,
    'statMultiplier' | 'statMultipliers'
  > & {
    readonly statMultipliers: EncounterEnemyStatMultipliers
  }

export type SavedEncounter =
  Omit<EncounterConfig, 'enemies'> & {
    readonly enemies: readonly SavedEncounterEnemy[]
  }

export type SavedGeneratedLevelNode =
  | GeneratedNonCombatNode
  | (
      Omit<GeneratedCombatNode, 'encounter'> & {
        readonly encounter: SavedEncounter
      }
    )

export type SavedGeneratedStage =
  Omit<GeneratedStage, 'bossDisplayName' | 'nodes'> & {
    readonly nodes: readonly SavedGeneratedLevelNode[]
  }

export type SavedRoundLevelMap =
  Omit<
    RoundLevelMap,
    'finalMissionId' | 'sideStages' | 'finalStage'
  > & {
    readonly sideStages: readonly SavedGeneratedStage[]
    readonly finalStage: SavedGeneratedStage
  }

export interface SavedStageExpedition {
  readonly status: 'exploring' | 'awaiting_reward'
  readonly stageId: string
  readonly currentNodeId: string | null
  readonly completedNodeIds: readonly string[]
  readonly abilityIds: readonly string[]
}

export type SavedBattleSession =
  | {
      readonly kind: 'encounter'
      readonly stageId: string
      readonly nodeId: string
    }
  | {
      readonly kind: 'champion'
      readonly challenger: ChampionChallengerSnapshot
    }

export type SavedBattle =
  | {
      readonly status: 'preparing'
    }
  | {
      readonly status: 'fighting'
      readonly session: SavedBattleSession
    }
  | {
      readonly status: 'finished'
      readonly session: SavedBattleSession
      readonly outcome: BattleOutcome
    }

interface SavedFusionTransaction {
  readonly selection: RosterFusionSelection
  readonly mainCharacterId: string
}

export type SavedFusionPhase =
  | {
      readonly status: 'closed'
    }
  | {
      readonly status: 'awaiting_new_skill_choice'
      readonly transaction: SavedFusionTransaction & {
        readonly targetSkillType: FusionTargetSkillType
        readonly projectedSkillProgress: SkillProgress
        readonly newSkill: DiscoveredSkill
        readonly settledLifetimeFusionExperienceReceived: number
      }
    }
  | {
      readonly status: 'awaiting_active_skill_branch_choice'
      readonly source: 'fusion'
      readonly transaction: SavedFusionTransaction & {
        readonly settledMainCharacter: RosterCharacter
      }
    }
  | {
      readonly status: 'awaiting_active_skill_branch_choice'
      readonly source: 'existing_character'
      readonly characterId: string
    }

export interface RoundSaveData {
  readonly roundSequence: number
  readonly money: number
  readonly roundElapsedSeconds: number
  readonly rosterCapacity: number
  readonly roster: readonly RosterCharacter[]
  readonly purchasedRecruitmentBatchCount: number
  readonly recruitmentPhase: SavedRecruitmentPhase
  readonly currentFormation: SavedFormationData
  readonly formationTemplates: readonly SavedFormationData[]
  readonly battle: SavedBattle
  readonly fusionPhase: SavedFusionPhase
  readonly roundMap: SavedRoundLevelMap
  readonly activeExpedition: SavedStageExpedition | null
  readonly completedStageIds: readonly string[]
  readonly nextChampionCandidate: ChampionSnapshot | null
}

export interface SaveDocument {
  readonly format: typeof SAVE_DOCUMENT_FORMAT
  readonly schemaVersion: typeof CURRENT_SAVE_SCHEMA_VERSION
  readonly saveId: string
  readonly revision: number
  readonly createdAtEpochMilliseconds: number
  readonly savedAtEpochMilliseconds: number
  readonly gameVersion: string
  readonly champion: ChampionSnapshot
  readonly currentRound: RoundSaveData
}

export interface SaveValidationIssue {
  readonly severity: 'error' | 'warning'
  readonly code: string
  readonly path: string
  readonly actualValue?: unknown
  readonly expected: string
}

export interface SaveRepair {
  readonly path: string
  readonly source:
    | 'derived'
    | 'migration'
    | 'version_default'
    | 'safe_default'
  readonly effect: string
  readonly valueSummary: string
}

export type SaveValidationResult =
  | {
      readonly ok: true
      readonly document: SaveDocument
      readonly issues: readonly []
      readonly repairs: readonly SaveRepair[]
    }
  | {
      readonly ok: false
      readonly issues: readonly SaveValidationIssue[]
    }

export interface MigratedSaveCandidate
  extends Record<string, unknown> {
  readonly schemaVersion: typeof CURRENT_SAVE_SCHEMA_VERSION
  readonly currentRound: Record<string, unknown>
}

export type SaveMigrationResult =
  | {
      readonly ok: true
      readonly document: MigratedSaveCandidate
      readonly sourceSchemaVersion: 0 | 1 | 2 | 3
      readonly repairs: readonly SaveRepair[]
      readonly issues: readonly []
    }
  | {
      readonly ok: false
      readonly issues: readonly SaveValidationIssue[]
    }
