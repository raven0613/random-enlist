import type {
  SaveRepair,
} from '../saveTypes.ts'

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object'
    && value !== null
    && !Array.isArray(value)
}

function addFallbackRepair(
  repairs: SaveRepair[],
  path: string,
  valueSummary: string,
): void {
  repairs.push({
    path,
    source: 'safe_default',
    effect: '交易資料不完整，回到不會重複結算的安全狀態',
    valueSummary,
  })
}

function hasValidSelection(value: unknown): boolean {
  return isRecord(value)
    && typeof value.mainCharacterId === 'string'
    && Array.isArray(value.rosterMaterialCharacterIds)
    && (
      value.candidateMaterialId === null
      || typeof value.candidateMaterialId === 'string'
    )
    && (
      value.targetSkillType === null
      || value.targetSkillType === 'active'
      || value.targetSkillType === 'passive'
    )
}

function hasValidFusionTransaction(
  phase: JsonRecord,
): boolean {
  if (!isRecord(phase.transaction)) {
    return false
  }

  const transaction = phase.transaction
  const hasCommonFields =
    typeof transaction.mainCharacterId === 'string'
    && hasValidSelection(transaction.selection)

  if (!hasCommonFields) {
    return false
  }

  if (phase.status === 'awaiting_new_skill_choice') {
    return (
      transaction.targetSkillType === 'active'
      || transaction.targetSkillType === 'passive'
    )
      && isRecord(transaction.projectedSkillProgress)
      && isRecord(transaction.newSkill)
      && typeof transaction
        .settledLifetimeFusionExperienceReceived === 'number'
      && Number.isFinite(
        transaction.settledLifetimeFusionExperienceReceived,
      )
  }

  return phase.status === 'awaiting_active_skill_branch_choice'
    && phase.source === 'fusion'
    && typeof transaction.settledActiveSkillId === 'string'
    && isRecord(transaction.settledActiveSkillProgress)
    && typeof transaction
      .settledLifetimeFusionExperienceReceived === 'number'
    && Number.isFinite(
      transaction.settledLifetimeFusionExperienceReceived,
    )
}

function repairFusion(
  round: JsonRecord,
  repairs: SaveRepair[],
): void {
  if (!isRecord(round.fusionPhase)) {
    return
  }

  const phase = round.fusionPhase
  const isSafe =
    phase.status === 'closed'
    || (
      phase.status === 'awaiting_active_skill_branch_choice'
      && phase.source === 'existing_character'
      && typeof phase.characterId === 'string'
    )
    || hasValidFusionTransaction(phase)

  if (!isSafe) {
    round.fusionPhase = {
      status: 'closed',
    }
    addFallbackRepair(
      repairs,
      'currentRound.fusionPhase',
      'closed',
    )
  }
}

function repairExpedition(
  round: JsonRecord,
  repairs: SaveRepair[],
): void {
  if (round.activeExpedition === null) {
    return
  }

  const expedition = round.activeExpedition
  const isSafe =
    isRecord(expedition)
    && (
      expedition.status === 'exploring'
      || expedition.status === 'awaiting_reward'
    )
    && typeof expedition.stageId === 'string'
    && (
      expedition.currentNodeId === null
      || typeof expedition.currentNodeId === 'string'
    )
    && Array.isArray(expedition.completedNodeIds)
    && Array.isArray(expedition.abilityIds)

  if (!isSafe) {
    round.activeExpedition = null
    addFallbackRepair(
      repairs,
      'currentRound.activeExpedition',
      'null',
    )
    return
  }

  if (!Object.prototype.hasOwnProperty.call(
    expedition,
    'pendingLootMoney',
  )) {
    expedition.pendingLootMoney = 0
    repairs.push({
      path: 'currentRound.activeExpedition.pendingLootMoney',
      source: 'version_default',
      effect: '補上缺少的待保全金錢安全預設',
      valueSummary: '0',
    })
  }
}

export function repairRoundTransactions(
  document: JsonRecord,
  repairs: SaveRepair[],
): void {
  if (!isRecord(document.currentRound)) {
    return
  }

  repairFusion(document.currentRound, repairs)
  repairExpedition(document.currentRound, repairs)
}
