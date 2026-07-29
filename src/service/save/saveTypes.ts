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
export const CURRENT_SAVE_SCHEMA_VERSION = 1

export interface RoundSaveDataV1 {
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
}

export interface SaveContentVersionsV1 {
  readonly levelRulesVersion: string
  readonly championRulesVersion: number
}

export interface SaveDocumentV1 {
  readonly format: typeof SAVE_DOCUMENT_FORMAT
  readonly schemaVersion: typeof CURRENT_SAVE_SCHEMA_VERSION
  readonly saveId: string
  readonly revision: number
  readonly createdAtEpochMilliseconds: number
  readonly savedAtEpochMilliseconds: number
  readonly gameVersion: string
  readonly contentVersions: SaveContentVersionsV1
  readonly champion: ChampionSnapshot
  readonly currentRound: RoundSaveDataV1
}

export interface SaveValidationIssue {
  readonly severity: 'error' | 'warning'
  readonly code: string
  readonly path: string
  readonly actualValue?: unknown
  readonly expected: string
}

export type SaveValidationResult =
  | {
      readonly ok: true
      readonly document: SaveDocumentV1
      readonly issues: readonly []
    }
  | {
      readonly ok: false
      readonly issues: readonly SaveValidationIssue[]
    }

export interface MigratedSaveCandidateV1
  extends Record<string, unknown> {
  readonly schemaVersion: typeof CURRENT_SAVE_SCHEMA_VERSION
  readonly currentRound: Record<string, unknown>
}

export type SaveMigrationResult =
  | {
      readonly ok: true
      readonly document: MigratedSaveCandidateV1
      readonly sourceSchemaVersion: 0 | 1
      readonly issues: readonly []
    }
  | {
      readonly ok: false
      readonly issues: readonly SaveValidationIssue[]
    }
