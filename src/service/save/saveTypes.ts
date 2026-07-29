import type {
  ChampionSnapshot,
} from '../champion/championTypes.ts'
import type {
  RosterCharacter,
} from '../character/characterTypes.ts'
import type {
  FormationData,
} from '../combat/formation/formationTypes.ts'
import type {
  FusionPhase,
} from '../fusion/fusionTypes.ts'
import type {
  RoundLevelMap,
  StageExpedition,
} from '../levels/levelTypes.ts'
import type {
  RecruitmentPhase,
} from '../recruitment/recruitmentTypes.ts'
import type {
  BattleOutcome,
} from '../combat/battle/combatTypes.ts'
import type {
  EconomyAudit,
} from '../economy/economyAudit.ts'
import type {
  BattleSessionStatus,
  RoundBattleSession,
} from '../combat/battle/battleSessionTypes.ts'

export const SAVE_DOCUMENT_FORMAT = 'random-enlist-save'
export const CURRENT_SAVE_SCHEMA_VERSION = 2

export interface RoundSaveDataV2 {
  readonly roundSequence: number
  readonly money: number
  readonly economyAudit: EconomyAudit
  readonly roundElapsedSeconds: number
  readonly rosterCapacity: number
  readonly roster: readonly RosterCharacter[]
  readonly purchasedRecruitmentBatchCount: number
  readonly recruitmentPhase: RecruitmentPhase
  readonly currentFormation: FormationData
  readonly formationTemplates: readonly FormationData[]
  readonly battleStatus: BattleSessionStatus
  readonly battleOutcome: BattleOutcome | null
  readonly battleSession: RoundBattleSession | null
  readonly fusionPhase: FusionPhase
  readonly roundMap: RoundLevelMap
  readonly selectedStageId: string | null
  readonly activeExpedition: StageExpedition | null
  readonly completedStageIds: readonly string[]
  readonly isFinalStageUnlocked: boolean
  readonly isFinalMissionCompleted: boolean
  readonly nextChampionCandidate: ChampionSnapshot | null
}

export interface SaveContentVersionsV2 {
  readonly levelRulesVersion: string
  readonly championRulesVersion: number
}

export interface SaveDocumentV2 {
  readonly format: typeof SAVE_DOCUMENT_FORMAT
  readonly schemaVersion: typeof CURRENT_SAVE_SCHEMA_VERSION
  readonly saveId: string
  readonly revision: number
  readonly createdAtEpochMilliseconds: number
  readonly savedAtEpochMilliseconds: number
  readonly gameVersion: string
  readonly contentVersions: SaveContentVersionsV2
  readonly champion: ChampionSnapshot
  readonly currentRound: RoundSaveDataV2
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
      readonly document: SaveDocumentV2
      readonly issues: readonly []
      readonly repairs: readonly SaveRepair[]
    }
  | {
      readonly ok: false
      readonly issues: readonly SaveValidationIssue[]
    }

export interface MigratedSaveCandidateV2
  extends Record<string, unknown> {
  readonly schemaVersion: typeof CURRENT_SAVE_SCHEMA_VERSION
  readonly currentRound: Record<string, unknown>
}

export type SaveMigrationResult =
  | {
      readonly ok: true
      readonly document: MigratedSaveCandidateV2
      readonly sourceSchemaVersion: 0 | 1 | 2
      readonly issues: readonly []
    }
  | {
      readonly ok: false
      readonly issues: readonly SaveValidationIssue[]
    }
