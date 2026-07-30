type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object'
    && value !== null
    && !Array.isArray(value)
}

function createSavedBattle(round: JsonRecord): JsonRecord {
  if (isRecord(round.battle)) {
    return round.battle
  }

  if (!isRecord(round.battleSession)) {
    return {
      status: 'preparing',
    }
  }

  const legacySession = round.battleSession
  let session: JsonRecord | null = null

  if (
    legacySession.kind === 'encounter'
    && typeof legacySession.stageId === 'string'
    && typeof legacySession.nodeId === 'string'
  ) {
    session = {
      kind: 'encounter',
      stageId: legacySession.stageId,
      nodeId: legacySession.nodeId,
    }
  } else if (
    legacySession.kind === 'champion'
    && isRecord(legacySession.challenger)
  ) {
    session = {
      kind: 'champion',
      challenger: legacySession.challenger,
    }
  }

  if (session === null) {
    return {
      status: 'preparing',
    }
  }

  if (
    round.battleStatus === 'finished'
    && (
      round.battleOutcome === 'player_victory'
      || round.battleOutcome === 'player_defeat'
    )
  ) {
    return {
      status: 'finished',
      session,
      outcome: round.battleOutcome,
    }
  }

  return {
    status: 'fighting',
    session,
  }
}

function createFusionTransaction(
  pendingResult: JsonRecord,
): JsonRecord | null {
  if (
    !isRecord(pendingResult.preview)
    || !isRecord(pendingResult.preview.selection)
    || !isRecord(pendingResult.preview.mainCharacter)
    || typeof pendingResult.preview.mainCharacter.id !== 'string'
  ) {
    return null
  }

  return {
    selection: pendingResult.preview.selection,
    mainCharacterId: pendingResult.preview.mainCharacter.id,
  }
}

function normalizeFusionPhase(round: JsonRecord): void {
  if (!isRecord(round.fusionPhase)) {
    return
  }

  const phase = round.fusionPhase

  if (phase.status === 'configuring') {
    round.fusionPhase = {
      status: 'closed',
    }
    return
  }

  if (
    phase.status === 'awaiting_new_skill_choice'
    && isRecord(phase.pendingResult)
    && isRecord(phase.pendingResult.preview)
  ) {
    const transaction = createFusionTransaction(
      phase.pendingResult,
    )

    round.fusionPhase = transaction === null
      ? { status: 'closed' }
      : {
          status: 'awaiting_new_skill_choice',
          transaction: {
            ...transaction,
            targetSkillType:
              phase.pendingResult.preview.targetSkillType,
            projectedSkillProgress:
              phase.pendingResult.preview.projectedSkillProgress,
            newSkill: phase.pendingResult.newSkill,
            settledLifetimeFusionExperienceReceived:
              phase.pendingResult
                .settledLifetimeFusionExperienceReceived,
          },
        }
    return
  }

  if (
    phase.status === 'awaiting_active_skill_branch_choice'
    && phase.source === 'fusion'
    && isRecord(phase.transaction)
    && isRecord(phase.transaction.settledMainCharacter)
  ) {
    const transaction = phase.transaction
    const settledMainCharacter =
      transaction.settledMainCharacter as JsonRecord

    round.fusionPhase = {
      status: phase.status,
      source: phase.source,
      transaction: {
        selection: transaction.selection,
        mainCharacterId: transaction.mainCharacterId,
        settledActiveSkillId:
          settledMainCharacter.activeSkillId,
        settledActiveSkillProgress:
          settledMainCharacter.activeSkillProgress,
        settledLifetimeFusionExperienceReceived:
          settledMainCharacter
            .lifetimeFusionExperienceReceived,
      },
    }
    return
  }

  if (
    phase.status === 'awaiting_active_skill_branch_choice'
    && phase.source === 'fusion'
    && isRecord(phase.pendingResult)
    && isRecord(phase.pendingResult.settledMainCharacter)
  ) {
    const transaction = createFusionTransaction(
      phase.pendingResult,
    )
    const settledMainCharacter =
      phase.pendingResult.settledMainCharacter

    round.fusionPhase = transaction === null
      ? { status: 'closed' }
      : {
          status: 'awaiting_active_skill_branch_choice',
          source: 'fusion',
          transaction: {
            ...transaction,
            settledActiveSkillId:
              settledMainCharacter.activeSkillId,
            settledActiveSkillProgress:
              settledMainCharacter.activeSkillProgress,
            settledLifetimeFusionExperienceReceived:
              settledMainCharacter
                .lifetimeFusionExperienceReceived,
          },
        }
  }
}

function normalizeExpedition(round: JsonRecord): void {
  if (!isRecord(round.activeExpedition)) {
    return
  }

  const expedition = round.activeExpedition

  if (
    expedition.status !== 'exploring'
    && expedition.status !== 'awaiting_reward'
  ) {
    expedition.status =
      Array.isArray(expedition.pendingRewardOptionIds)
      && expedition.pendingRewardOptionIds.length > 0
        ? 'awaiting_reward'
        : 'exploring'
  }

  delete expedition.availableNodeIds
  delete expedition.pendingRewardOptionIds
}

export function normalizeLegacyRoundState(
  round: JsonRecord,
): void {
  round.battle = createSavedBattle(round)
  normalizeFusionPhase(round)
  normalizeExpedition(round)
}
