import type {
  SaveValidationIssue,
} from '../saveTypes.ts'
import type {
  SaveValidationDependencies,
} from './saveValidationTypes.ts'
import type {
  RoundReferenceIndex,
} from './validateRoundReferences.ts'
import {
  addSaveIssue,
  isRecord,
  requireArrayField,
  requireRecordField,
  requireStringField,
} from './saveValidationHelpers.ts'
import {
  validateCharacterSave,
} from './validateCharacterSave.ts'

function validateRecruitment(
  round: Record<string, unknown>,
  dependencies: SaveValidationDependencies,
  issues: SaveValidationIssue[],
): void {
  const phase = requireRecordField(
    round,
    'recruitmentPhase',
    'currentRound',
    issues,
  )

  if (phase === null) {
    return
  }

  const allowedStatuses = new Set([
    'closed',
    'choosing_candidate',
    'choosing_replacement',
  ])

  if (
    typeof phase.status !== 'string'
    || !allowedStatuses.has(phase.status)
  ) {
    addSaveIssue(issues, {
      code: 'RECRUITMENT_PHASE_INVALID',
      path: 'currentRound.recruitmentPhase.status',
      actualValue: phase.status,
      expected: 'a supported recruitment phase',
    })
    return
  }

  if (phase.status === 'closed') {
    return
  }

  const batch = requireRecordField(
    phase,
    'batch',
    'currentRound.recruitmentPhase',
    issues,
  )
  const candidates = batch === null
    ? null
    : requireArrayField(
        batch,
        'candidates',
        'currentRound.recruitmentPhase.batch',
        issues,
      )

  if (
    candidates !== null
    && candidates.length
      !== dependencies.recruitmentConfig.candidatesPerBatch
  ) {
    addSaveIssue(issues, {
      code: 'RECRUITMENT_BATCH_SIZE_INVALID',
      path: 'currentRound.recruitmentPhase.batch.candidates',
      actualValue: candidates.length,
      expected:
        `${dependencies.recruitmentConfig.candidatesPerBatch} candidates`,
    })
  }

  const candidateIds = new Set<string>()
  candidates?.forEach((candidate, index) => {
    const candidateId = validateCharacterSave(
      candidate,
      `currentRound.recruitmentPhase.batch.candidates[${index}]`,
      dependencies,
      issues,
      'candidate',
    )

    if (candidateId !== null) {
      if (candidateIds.has(candidateId)) {
        addSaveIssue(issues, {
          code: 'CHARACTER_ID_DUPLICATE',
          path:
            `currentRound.recruitmentPhase.batch.candidates[${index}].id`,
          actualValue: candidateId,
          expected: 'a unique candidate id',
        })
      }
      candidateIds.add(candidateId)
    }
  })

  if (phase.status === 'choosing_replacement') {
    const selectedCandidateId = requireStringField(
      phase,
      'selectedCandidateId',
      'currentRound.recruitmentPhase',
      issues,
    )

    if (
      selectedCandidateId !== null
      && !candidateIds.has(selectedCandidateId)
    ) {
      addSaveIssue(issues, {
        code: 'RECRUITMENT_CANDIDATE_NOT_FOUND',
        path:
          'currentRound.recruitmentPhase.selectedCandidateId',
        actualValue: selectedCandidateId,
        expected: 'a candidate in the saved batch',
      })
    }
  }
}

function validateBattle(
  round: Record<string, unknown>,
  references: RoundReferenceIndex,
  issues: SaveValidationIssue[],
): void {
  const status = round.battleStatus
  const outcome = round.battleOutcome
  const session = round.battleSession

  if (
    !new Set(['preparing', 'fighting', 'finished']).has(
      String(status),
    )
  ) {
    addSaveIssue(issues, {
      code: 'BATTLE_STATUS_INVALID',
      path: 'currentRound.battleStatus',
      actualValue: status,
      expected: 'preparing, fighting, or finished',
    })
    return
  }

  if (
    outcome !== null
    && outcome !== 'player_victory'
    && outcome !== 'player_defeat'
  ) {
    addSaveIssue(issues, {
      code: 'BATTLE_OUTCOME_INVALID',
      path: 'currentRound.battleOutcome',
      actualValue: outcome,
      expected: 'null or a supported battle outcome',
    })
  }

  if (status === 'finished' && outcome === null) {
    addSaveIssue(issues, {
      code: 'BATTLE_STATE_INCONSISTENT',
      path: 'currentRound.battleOutcome',
      actualValue: outcome,
      expected: 'an outcome for a finished battle',
    })
  }

  if (session === null) {
    return
  }

  if (!isRecord(session) || !isRecord(session.setup)) {
    addSaveIssue(issues, {
      code: 'BATTLE_SESSION_INVALID',
      path: 'currentRound.battleSession',
      actualValue: session,
      expected: 'a battle session with an immutable setup',
    })
    return
  }

  requireStringField(
    session.setup,
    'encounterId',
    'currentRound.battleSession.setup',
    issues,
  )
  const teams = requireRecordField(
    session.setup,
    'teams',
    'currentRound.battleSession.setup',
    issues,
  )

  if (teams !== null) {
    requireArrayField(
      teams,
      'player',
      'currentRound.battleSession.setup.teams',
      issues,
    )
    requireArrayField(
      teams,
      'enemy',
      'currentRound.battleSession.setup.teams',
      issues,
    )
  }

  if (session.kind === 'encounter') {
    const stageId = requireStringField(
      session,
      'stageId',
      'currentRound.battleSession',
      issues,
    )
    const nodeId = requireStringField(
      session,
      'nodeId',
      'currentRound.battleSession',
      issues,
    )

    if (
      stageId !== null
      && nodeId !== null
      && !references.nodeIdsByStage.get(stageId)?.has(nodeId)
    ) {
      addSaveIssue(issues, {
        code: 'BATTLE_NODE_NOT_FOUND',
        path: 'currentRound.battleSession.nodeId',
        actualValue: nodeId,
        expected: 'a node in the saved battle stage',
      })
    }
  } else if (session.kind !== 'champion') {
    addSaveIssue(issues, {
      code: 'BATTLE_SESSION_KIND_INVALID',
      path: 'currentRound.battleSession.kind',
      actualValue: session.kind,
      expected: 'encounter or champion',
    })
  }
}

function validateExpedition(
  round: Record<string, unknown>,
  dependencies: SaveValidationDependencies,
  references: RoundReferenceIndex,
  issues: SaveValidationIssue[],
): void {
  const expedition = round.activeExpedition

  if (expedition === null) {
    return
  }

  if (!isRecord(expedition)) {
    addSaveIssue(issues, {
      code: 'EXPEDITION_INVALID',
      path: 'currentRound.activeExpedition',
      actualValue: expedition,
      expected: 'null or an expedition object',
    })
    return
  }

  const stageId = requireStringField(
    expedition,
    'stageId',
    'currentRound.activeExpedition',
    issues,
  )
  const stageNodeIds = stageId === null
    ? undefined
    : references.nodeIdsByStage.get(stageId)

  if (stageId !== null && stageNodeIds === undefined) {
    addSaveIssue(issues, {
      code: 'EXPEDITION_STAGE_NOT_FOUND',
      path: 'currentRound.activeExpedition.stageId',
      actualValue: stageId,
      expected: 'a generated stage id',
    })
  }

  const currentNodeId = expedition.currentNodeId
  if (
    currentNodeId !== null
    && (
      typeof currentNodeId !== 'string'
      || !stageNodeIds?.has(currentNodeId)
    )
  ) {
    addSaveIssue(issues, {
      code: 'EXPEDITION_NODE_NOT_FOUND',
      path: 'currentRound.activeExpedition.currentNodeId',
      actualValue: currentNodeId,
      expected: 'null or a node in the expedition stage',
    })
  }

  ;[
    'availableNodeIds',
    'completedNodeIds',
  ].forEach((key) => {
    const nodeIds = requireArrayField(
      expedition,
      key,
      'currentRound.activeExpedition',
      issues,
    )

    nodeIds?.forEach((nodeId, index) => {
      if (
        typeof nodeId !== 'string'
        || !stageNodeIds?.has(nodeId)
      ) {
        addSaveIssue(issues, {
          code: 'EXPEDITION_NODE_NOT_FOUND',
          path:
            `currentRound.activeExpedition.${key}[${index}]`,
          actualValue: nodeId,
          expected: 'a node in the expedition stage',
        })
      }
    })
  })

  const configuredAbilityIds = new Set(
    dependencies.levelContent.expeditionAbilities.map(
      ({ id }) => id,
    ),
  )
  const abilityIds = requireArrayField(
    expedition,
    'abilityIds',
    'currentRound.activeExpedition',
    issues,
  )
  abilityIds?.forEach((abilityId, index) => {
    if (
      typeof abilityId !== 'string'
      || !configuredAbilityIds.has(abilityId)
    ) {
      addSaveIssue(issues, {
        code: 'EXPEDITION_ABILITY_UNKNOWN',
        path:
          `currentRound.activeExpedition.abilityIds[${index}]`,
        actualValue: abilityId,
        expected: 'a configured expedition ability id',
      })
    }
  })

  const pendingOptions = requireArrayField(
    expedition,
    'pendingRewardOptionIds',
    'currentRound.activeExpedition',
    issues,
  )
  pendingOptions?.forEach((optionId, index) => {
    if (typeof optionId !== 'string') {
      addSaveIssue(issues, {
        code: 'EXPEDITION_REWARD_OPTION_INVALID',
        path:
          `currentRound.activeExpedition.pendingRewardOptionIds[${index}]`,
        actualValue: optionId,
        expected: 'a reward option id',
      })
    }
  })
}

export function validateRoundPhases(
  round: Record<string, unknown>,
  dependencies: SaveValidationDependencies,
  references: RoundReferenceIndex,
  issues: SaveValidationIssue[],
): void {
  validateRecruitment(round, dependencies, issues)
  validateBattle(round, references, issues)
  validateExpedition(
    round,
    dependencies,
    references,
    issues,
  )
}
