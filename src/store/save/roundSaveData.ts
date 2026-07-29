import {
  createChampionBattleSetup,
} from '../../service/champion/championBattle.ts'
import {
  createBattleSetup,
} from '../../service/combat/battle/createBattleSetup.ts'
import {
  applyExpeditionAbilities,
} from '../../service/levels/applyExpeditionAbilities.ts'
import {
  createEconomyAudit,
} from '../../service/economy/economyAudit.ts'
import {
  calculateRecruitmentCost,
} from '../../service/recruitment/calculateRecruitmentCost.ts'
import {
  getSavedLevelRuleCompatibility,
} from '../../service/save/compatibility/levelRuleCompatibility.ts'
import type {
  RoundSaveData,
  SavedBattleSession,
} from '../../service/save/saveTypes.ts'
import {
  createSavedExpedition,
  createSavedRoundMap,
  hydrateExpedition,
  hydrateRoundMap,
} from '../../service/save/transforms/roundMapSaveTransforms.ts'
import {
  createSavedBattle,
  createSavedFormation,
  createSavedFusionPhase,
  createSavedRecruitmentPhase,
  hydrateBattle,
  hydrateFormation,
  hydrateFusionPhase,
  hydrateRecruitmentPhase,
} from '../../service/save/transforms/roundStateSaveTransforms.ts'
import type {
  SaveValidationDependencies,
} from '../../service/save/validation/saveValidationTypes.ts'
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
): RoundSaveData {
  const completedStageIds =
    state.isFinalMissionCompleted
    && !state.completedStageIds.includes(
      state.roundMap.finalStage.id,
    )
      ? [
          ...state.completedStageIds,
          state.roundMap.finalStage.id,
        ]
      : [...state.completedStageIds]

  return {
    roundSequence: state.roundSequence,
    money: state.money,
    roundElapsedSeconds: state.roundElapsedSeconds,
    rosterCapacity: state.rosterCapacity,
    roster: state.roster,
    purchasedRecruitmentBatchCount:
      state.purchasedRecruitmentBatchCount,
    recruitmentPhase: createSavedRecruitmentPhase(
      state.recruitmentPhase,
    ),
    currentFormation: createSavedFormation(
      state.currentFormation,
    ),
    formationTemplates: state.formationTemplates.map(
      createSavedFormation,
    ),
    battle: createSavedBattle({
      outcome: state.battleOutcome,
      session: state.battleSession,
      status: state.battleStatus,
    }),
    fusionPhase: createSavedFusionPhase(state.fusionPhase),
    roundMap: createSavedRoundMap(state.roundMap),
    activeExpedition: createSavedExpedition(
      state.activeExpedition,
    ),
    completedStageIds,
    nextChampionCandidate: state.nextChampionCandidate,
  }
}

function findEncounterSetup({
  currentRound,
  dependencies,
  roundMap,
  session,
}: {
  readonly currentRound: RoundSaveData
  readonly dependencies: SaveValidationDependencies
  readonly roundMap: RoundStoreState['roundMap']
  readonly session: Extract<
    SavedBattleSession,
    { readonly kind: 'encounter' }
  >
}) {
  const stage = [
    ...roundMap.sideStages,
    roundMap.finalStage,
  ].find(({ id }) => id === session.stageId)
  const node = stage?.nodes.find(
    ({ id }) => id === session.nodeId,
  )

  if (
    !node
    || (
      node.type !== 'combat'
      && node.type !== 'elite'
      && node.type !== 'boss'
    )
  ) {
    return null
  }

  try {
    return applyExpeditionAbilities({
      abilities: dependencies.levelContent.expeditionAbilities,
      abilityIds:
        currentRound.activeExpedition?.abilityIds ?? [],
      setup: createBattleSetup({
        battleConfig: dependencies.battleConfig,
        encounter: node.encounter,
        formation: hydrateFormation(
          currentRound.currentFormation,
        ),
        monsters: dependencies.monsters,
        roster: currentRound.roster,
      }),
    })
  } catch {
    return null
  }
}

function createSetupFromSavedSession({
  champion,
  currentRound,
  dependencies,
  roundMap,
  session,
}: {
  readonly champion: RoundStoreState['champion']
  readonly currentRound: RoundSaveData
  readonly dependencies: SaveValidationDependencies
  readonly roundMap: RoundStoreState['roundMap']
  readonly session: SavedBattleSession
}) {
  if (session.kind === 'encounter') {
    return findEncounterSetup({
      currentRound,
      dependencies,
      roundMap,
      session,
    })
  }

  try {
    return createChampionBattleSetup({
      battleConfig: dependencies.battleConfig,
      champion,
      challenger: session.challenger,
    })
  } catch {
    return null
  }
}

function deriveFinalStageUnlocked(
  currentRound: RoundSaveData,
): boolean {
  const savedRules = getSavedLevelRuleCompatibility(
    currentRound.roundMap.rulesVersion,
  )
  const requiredBossCount =
    savedRules?.finalStageUnlockBossCount
      ?? Number.POSITIVE_INFINITY
  const completedIds = new Set(currentRound.completedStageIds)
  const completedSideBossCount =
    currentRound.roundMap.sideStages.filter(
      ({ id }) => completedIds.has(id),
    ).length

  return completedIds.has(currentRound.roundMap.finalStage.id)
    || completedSideBossCount >= requiredBossCount
}

export function createRoundStoreHydrationData({
  champion,
  currentRound,
  dependencies,
}: {
  readonly champion: RoundStoreState['champion']
  readonly currentRound: RoundSaveData
  readonly dependencies: SaveValidationDependencies
}): RoundStoreHydrationData {
  const roundMap = hydrateRoundMap(currentRound.roundMap)
  const completedStageIds = [
    ...currentRound.completedStageIds,
  ]
  const fusionPhase = hydrateFusionPhase(
    currentRound.fusionPhase,
    currentRound.roster,
  )
  const battle = hydrateBattle({
    battle: currentRound.battle,
    createSetup: (session) =>
      createSetupFromSavedSession({
        champion,
        currentRound,
        dependencies,
        roundMap,
        session,
      }),
  })

  return {
    roundSequence: currentRound.roundSequence,
    money: currentRound.money,
    economyAudit: {
      ...createEconomyAudit(currentRound.money),
      legacyBaseline: true,
    },
    roundElapsedSeconds: currentRound.roundElapsedSeconds,
    rosterCapacity: currentRound.rosterCapacity,
    roster: currentRound.roster,
    purchasedRecruitmentBatchCount:
      currentRound.purchasedRecruitmentBatchCount,
    recruitmentPhase: hydrateRecruitmentPhase(
      currentRound.recruitmentPhase,
    ),
    currentFormation: hydrateFormation(
      currentRound.currentFormation,
    ),
    formationTemplates: currentRound.formationTemplates.map(
      hydrateFormation,
    ),
    ...battle,
    fusionPhase,
    roundMap,
    selectedStageId: null,
    activeExpedition: hydrateExpedition(
      currentRound.activeExpedition,
      roundMap,
    ),
    completedStageIds,
    isFinalStageUnlocked:
      deriveFinalStageUnlocked(currentRound),
    isFinalMissionCompleted:
      completedStageIds.includes(roundMap.finalStage.id),
    nextChampionCandidate:
      currentRound.nextChampionCandidate,
    champion,
    levelRules: dependencies.levelContent.rules,
    nextRecruitmentCost: calculateRecruitmentCost(
      dependencies.recruitmentConfig,
      currentRound.purchasedRecruitmentBatchCount,
    ),
    isFormationOverlayOpen: false,
  }
}
