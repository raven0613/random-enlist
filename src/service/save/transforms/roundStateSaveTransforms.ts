import type {
  FormationData,
} from '../../combat/formation/formationTypes.ts'
import type {
  BattleOutcome,
  BattleSetup,
} from '../../combat/battle/combatTypes.ts'
import type {
  BattleSessionStatus,
  RoundBattleSession,
} from '../../combat/battle/battleSessionTypes.ts'
import type {
  CandidateCharacter,
  RosterCharacter,
  SkillProgress,
} from '../../character/characterTypes.ts'
import type {
  RecruitmentPhase,
} from '../../recruitment/recruitmentTypes.ts'
import type {
  FusionPhase,
  FusionTargetSkillType,
  RosterFusionPreview,
  RosterFusionSelection,
} from '../../fusion/fusionTypes.ts'
import type {
  SavedBattle,
  SavedBattleSession,
  SavedCandidateCharacter,
  SavedFormationData,
  SavedFusionPhase,
  SavedRecruitmentPhase,
} from '../saveTypes.ts'

export function createSavedFormation(
  formation: FormationData,
): SavedFormationData {
  return {
    id: formation.id,
    name: formation.name,
    slots: formation.slots.map((slot) => ({
      characterId: slot.characterId,
      positionX: slot.positionX,
    })),
  }
}

export function hydrateFormation(
  formation: SavedFormationData,
): FormationData {
  return {
    id: formation.id,
    name: formation.name,
    slots: formation.slots.map((slot, index) => ({
      slotId: `formation-slot-${index + 1}`,
      characterId: slot.characterId,
      positionX: slot.positionX,
    })),
  }
}

function createSavedCandidate(
  candidate: CandidateCharacter,
): SavedCandidateCharacter {
  return {
    id: candidate.id,
    name: candidate.name,
    portraitId: candidate.portraitId,
    professionId: candidate.professionId,
    rarity: candidate.rarity,
    stats: candidate.stats,
    basicAttackId: candidate.basicAttackId,
    activeSkillId: candidate.activeSkillId,
    activeSkillProgress: candidate.activeSkillProgress,
    passiveAbilityId: candidate.passiveAbilityId,
    passiveAbilityProgress: candidate.passiveAbilityProgress,
    lifetimeFusionExperienceReceived:
      candidate.lifetimeFusionExperienceReceived,
  }
}

function hydrateCandidate(
  candidate: SavedCandidateCharacter,
): CandidateCharacter {
  return {
    ...candidate,
    status: 'candidate',
    recruitedAtRoundSeconds: null,
    idleSinceRoundSeconds: null,
  }
}

export function createSavedRecruitmentPhase(
  phase: RecruitmentPhase,
): SavedRecruitmentPhase {
  if (phase.status === 'closed') {
    return phase
  }

  const batch = {
    candidates: phase.batch.candidates.map(
      createSavedCandidate,
    ),
  }

  return phase.status === 'choosing_candidate'
    ? {
        status: phase.status,
        batch,
      }
    : {
        status: phase.status,
        batch,
        selectedCandidateId: phase.selectedCandidateId,
      }
}

export function hydrateRecruitmentPhase(
  phase: SavedRecruitmentPhase,
): RecruitmentPhase {
  if (phase.status === 'closed') {
    return phase
  }

  const batch = {
    candidates: phase.batch.candidates.map(hydrateCandidate),
  }

  return phase.status === 'choosing_candidate'
    ? {
        status: phase.status,
        batch,
      }
    : {
        status: phase.status,
        batch,
        selectedCandidateId: phase.selectedCandidateId,
      }
}

function createSavedBattleSession(
  session: RoundBattleSession,
): SavedBattleSession {
  return session.kind === 'encounter'
    ? {
        kind: session.kind,
        stageId: session.stageId,
        nodeId: session.nodeId,
      }
    : {
        kind: session.kind,
        challenger: session.challenger,
      }
}

export function createSavedBattle({
  outcome,
  session,
  status,
}: {
  readonly outcome: BattleOutcome | null
  readonly session: RoundBattleSession | null
  readonly status: BattleSessionStatus
}): SavedBattle {
  if (status === 'preparing' || session === null) {
    return {
      status: 'preparing',
    }
  }

  const savedSession = createSavedBattleSession(session)

  return status === 'finished' && outcome !== null
    ? {
        status,
        session: savedSession,
        outcome,
      }
    : {
        status: 'fighting',
        session: savedSession,
      }
}

export function hydrateBattle({
  battle,
  createSetup,
}: {
  readonly battle: SavedBattle
  readonly createSetup: (
    session: SavedBattleSession,
  ) => BattleSetup | null
}): {
  readonly battleStatus: BattleSessionStatus
  readonly battleOutcome: BattleOutcome | null
  readonly battleSession: RoundBattleSession | null
} {
  if (battle.status === 'preparing') {
    return {
      battleStatus: 'preparing',
      battleOutcome: null,
      battleSession: null,
    }
  }

  const setup = createSetup(battle.session)

  if (setup === null) {
    return {
      battleStatus: 'preparing',
      battleOutcome: null,
      battleSession: null,
    }
  }

  const battleSession: RoundBattleSession =
    battle.session.kind === 'encounter'
      ? {
          ...battle.session,
          setup,
        }
      : {
          ...battle.session,
          setup,
        }

  return {
    battleStatus: battle.status,
    battleOutcome:
      battle.status === 'finished'
        ? battle.outcome
        : null,
    battleSession,
  }
}

export function createSavedFusionPhase(
  phase: FusionPhase,
): SavedFusionPhase {
  if (phase.status === 'closed' || phase.status === 'configuring') {
    return {
      status: 'closed',
    }
  }

  if (phase.status === 'awaiting_new_skill_choice') {
    const { pendingResult } = phase

    return {
      status: phase.status,
      transaction: {
        selection: pendingResult.preview.selection,
        mainCharacterId: pendingResult.preview.mainCharacter.id,
        targetSkillType: pendingResult.preview.targetSkillType,
        projectedSkillProgress:
          pendingResult.preview.projectedSkillProgress,
        newSkill: pendingResult.newSkill,
        settledLifetimeFusionExperienceReceived:
          pendingResult.settledLifetimeFusionExperienceReceived,
      },
    }
  }

  if (phase.source === 'existing_character') {
    return phase
  }

  return {
    status: phase.status,
    source: phase.source,
    transaction: {
      selection: phase.pendingResult.preview.selection,
      mainCharacterId:
        phase.pendingResult.preview.mainCharacter.id,
      settledActiveSkillId:
        phase.pendingResult.settledMainCharacter.activeSkillId,
      settledActiveSkillProgress:
        phase.pendingResult.settledMainCharacter
          .activeSkillProgress,
      settledLifetimeFusionExperienceReceived:
        phase.pendingResult.settledMainCharacter
          .lifetimeFusionExperienceReceived,
    },
  }
}

function getCurrentSkillProgress(
  character: RosterCharacter,
  targetSkillType: FusionTargetSkillType,
): SkillProgress {
  return targetSkillType === 'active'
    ? character.activeSkillProgress
    : character.passiveAbilityProgress
}

function createHydratedFusionPreview({
  mainCharacter,
  projectedSkillProgress,
  selection,
  settledLifetimeFusionExperienceReceived,
  targetSkillType,
}: {
  readonly mainCharacter: RosterCharacter
  readonly projectedSkillProgress: SkillProgress
  readonly selection: RosterFusionSelection
  readonly settledLifetimeFusionExperienceReceived: number
  readonly targetSkillType: FusionTargetSkillType
}): RosterFusionPreview {
  const currentSkillProgress = getCurrentSkillProgress(
    mainCharacter,
    targetSkillType,
  )
  const totalSkillExperience = Math.max(
    0,
    settledLifetimeFusionExperienceReceived
      - mainCharacter.lifetimeFusionExperienceReceived,
  )

  return {
    selection,
    mainCharacter,
    materials: [],
    releasedRosterCapacity:
      selection.rosterMaterialCharacterIds.length,
    totalLostDuesPerSecond: 0,
    totalSkillExperience,
    targetSkillType,
    maximumSkillLevel: Math.max(
      currentSkillProgress.level,
      projectedSkillProgress.level,
    ),
    currentSkillProgress,
    currentExperienceRequiredForNextLevel: null,
    projectedSkillProgress,
    projectedExperienceRequiredForNextLevel: null,
    levelsGained: Math.max(
      0,
      projectedSkillProgress.level - currentSkillProgress.level,
    ),
    discardedExperience: 0,
    newSkillDiscoveryChance: 0,
  }
}

export function hydrateFusionPhase(
  phase: SavedFusionPhase,
  roster: readonly RosterCharacter[],
): FusionPhase {
  if (
    phase.status === 'closed'
    || (
      phase.status === 'awaiting_active_skill_branch_choice'
      && phase.source === 'existing_character'
    )
  ) {
    return phase
  }

  const mainCharacter = roster.find(
    ({ id }) => id === phase.transaction.mainCharacterId,
  )

  if (!mainCharacter) {
    return {
      status: 'closed',
    }
  }

  if (phase.status === 'awaiting_new_skill_choice') {
    const preview = createHydratedFusionPreview({
      mainCharacter,
      projectedSkillProgress:
        phase.transaction.projectedSkillProgress,
      selection: phase.transaction.selection,
      settledLifetimeFusionExperienceReceived:
        phase.transaction
          .settledLifetimeFusionExperienceReceived,
      targetSkillType: phase.transaction.targetSkillType,
    })

    return {
      status: phase.status,
      pendingResult: {
        preview,
        newSkill: phase.transaction.newSkill,
        settledLifetimeFusionExperienceReceived:
          phase.transaction
            .settledLifetimeFusionExperienceReceived,
      },
    }
  }

  const settledMainCharacter: RosterCharacter = {
    ...mainCharacter,
    activeSkillId: phase.transaction.settledActiveSkillId,
    activeSkillProgress:
      phase.transaction.settledActiveSkillProgress,
    lifetimeFusionExperienceReceived:
      phase.transaction
        .settledLifetimeFusionExperienceReceived,
  }
  const preview = createHydratedFusionPreview({
    mainCharacter,
    projectedSkillProgress:
      settledMainCharacter.activeSkillProgress,
    selection: phase.transaction.selection,
    settledLifetimeFusionExperienceReceived:
      settledMainCharacter.lifetimeFusionExperienceReceived,
    targetSkillType: 'active',
  })

  return {
    status: phase.status,
    source: phase.source,
    pendingResult: {
      preview,
      settledMainCharacter,
    },
  }
}
