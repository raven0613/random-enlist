import type {
  LevelRulesConfig,
} from '../../service/levels/levelTypes.ts'
import type {
  RoundSaveDataV2,
} from '../../service/save/saveTypes.ts'
import {
  calculateRecruitmentCost,
} from '../../service/recruitment/calculateRecruitmentCost.ts'
import type {
  RecruitmentConfig,
} from '../../configs/recruitment/recruitmentConfig.ts'
import type {
  RoundStoreState,
} from '../createRoundStore.ts'

export type RoundStoreHydrationData = Pick<
  RoundStoreState,
  | 'activeExpedition'
  | 'battleOutcome'
  | 'battleSession'
  | 'battleStatus'
  | 'champion'
  | 'completedStageIds'
  | 'currentFormation'
  | 'economyAudit'
  | 'formationTemplates'
  | 'fusionPhase'
  | 'isFinalMissionCompleted'
  | 'isFinalStageUnlocked'
  | 'isFormationOverlayOpen'
  | 'levelRules'
  | 'money'
  | 'nextRecruitmentCost'
  | 'nextChampionCandidate'
  | 'purchasedRecruitmentBatchCount'
  | 'recruitmentPhase'
  | 'roster'
  | 'rosterCapacity'
  | 'roundElapsedSeconds'
  | 'roundMap'
  | 'roundSequence'
  | 'selectedStageId'
>

type RoundSaveSourceData = Omit<
  RoundStoreHydrationData,
  | 'champion'
  | 'isFormationOverlayOpen'
  | 'levelRules'
  | 'nextRecruitmentCost'
>

export function createRoundSaveData(
  state: RoundSaveSourceData,
): RoundSaveDataV2 {
  return {
    roundSequence: state.roundSequence,
    money: state.money,
    economyAudit: state.economyAudit,
    roundElapsedSeconds: state.roundElapsedSeconds,
    rosterCapacity: state.rosterCapacity,
    roster: state.roster,
    purchasedRecruitmentBatchCount:
      state.purchasedRecruitmentBatchCount,
    recruitmentPhase: state.recruitmentPhase,
    currentFormation: state.currentFormation,
    formationTemplates: state.formationTemplates,
    battleStatus: state.battleStatus,
    battleOutcome: state.battleOutcome,
    battleSession: state.battleSession,
    fusionPhase:
      state.fusionPhase.status === 'configuring'
        ? {
            status: 'closed',
          }
        : state.fusionPhase,
    roundMap: state.roundMap,
    selectedStageId: state.selectedStageId,
    activeExpedition: state.activeExpedition,
    completedStageIds: state.completedStageIds,
    isFinalStageUnlocked: state.isFinalStageUnlocked,
    isFinalMissionCompleted: state.isFinalMissionCompleted,
    nextChampionCandidate: state.nextChampionCandidate,
  }
}

export function createRoundStoreHydrationData({
  champion,
  currentRound,
  levelRules,
  recruitmentConfig,
}: {
  readonly champion: RoundStoreState['champion']
  readonly currentRound: RoundSaveDataV2
  readonly levelRules: LevelRulesConfig
  readonly recruitmentConfig: RecruitmentConfig
}): RoundStoreHydrationData {
  return {
    ...currentRound,
    champion,
    levelRules,
    nextRecruitmentCost: calculateRecruitmentCost(
      recruitmentConfig,
      currentRound.purchasedRecruitmentBatchCount,
    ),
    isFormationOverlayOpen: false,
  }
}
