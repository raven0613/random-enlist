import type {
  MonsterConfig,
} from '../configs/combat/monsters.ts'
import type {
  FormationConfig,
} from '../configs/combat/formationConfig.ts'
import type {
  RecruitmentConfig,
} from '../configs/recruitment/recruitmentConfig.ts'
import type {
  LevelContentConfig,
} from '../service/levels/levelTypes.ts'
import type {
  RandomSource,
} from '../service/character/characterTypes.ts'
import {
  calculateRecruitmentCost,
} from '../service/recruitment/calculateRecruitmentCost.ts'
import {
  createEmptyFormation,
} from '../service/combat/formation/formationOperations.ts'
import {
  generateRoundLevelMap,
} from '../service/levels/generateRoundLevelMap.ts'
import {
  createEconomyAudit,
} from '../service/economy/economyAudit.ts'

export function createInitialRoundState({
  formationConfig,
  levelContent,
  monsters,
  randomSource,
  recruitmentConfig,
  roundSequence,
}: {
  readonly formationConfig: FormationConfig
  readonly levelContent: LevelContentConfig
  readonly monsters: readonly MonsterConfig[]
  readonly randomSource: RandomSource
  readonly recruitmentConfig: RecruitmentConfig
  readonly roundSequence: number
}) {
  return {
    roundSequence,
    money: recruitmentConfig.initialMoney,
    economyAudit: createEconomyAudit(
      recruitmentConfig.initialMoney,
    ),
    roundElapsedSeconds: 0,
    rosterCapacity: recruitmentConfig.initialRosterCapacity,
    roster: [],
    purchasedRecruitmentBatchCount: 0,
    nextRecruitmentCost: calculateRecruitmentCost(
      recruitmentConfig,
      0,
    ),
    recruitmentPhase: {
      status: 'closed' as const,
    },
    isRecruitmentOverlayOpen: false,
    currentFormation: createEmptyFormation({
      config: formationConfig,
      formationId: 'current-formation',
      formationName: formationConfig.defaultCurrentFormationName,
    }),
    formationTemplates: [],
    isFormationOverlayOpen: false,
    battleStatus: 'preparing' as const,
    battleOutcome: null,
    battleSession: null,
    nextChampionCandidate: null,
    fusionPhase: {
      status: 'closed' as const,
    },
    levelRules: levelContent.rules,
    roundMap: generateRoundLevelMap({
      content: levelContent,
      monsters,
      randomSource,
    }),
    selectedStageId: null,
    activeExpedition: null,
    latestExpeditionSettlement: null,
    pendingExpeditionExitConfirmation: null,
    completedStageIds: [],
    isFinalStageUnlocked: false,
    isFinalMissionCompleted: false,
  }
}
