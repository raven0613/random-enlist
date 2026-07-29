import {
  CURRENT_SAVE_SCHEMA_VERSION,
} from '../saveTypes.ts'
import type {
  MigratedSaveCandidate,
  SaveMigrationResult,
  SaveRepair,
} from '../saveTypes.ts'
import {
  normalizeLegacyRoundState,
} from './normalizeLegacyRoundState.ts'

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object'
    && value !== null
    && !Array.isArray(value)
}

function cloneJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(cloneJsonValue)
  }

  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        cloneJsonValue(entry),
      ]),
    )
  }

  return value
}

function addMigrationRepair(
  repairs: SaveRepair[],
  path: string,
  effect: string,
): void {
  repairs.push({
    path,
    source: 'migration',
    effect,
    valueSummary: 'schema 3 單一權威格式',
  })
}

function removeLegacyField(
  record: JsonRecord,
  key: string,
  path: string,
  repairs: SaveRepair[],
): void {
  if (!Object.prototype.hasOwnProperty.call(record, key)) {
    return
  }

  delete record[key]
  addMigrationRepair(
    repairs,
    `${path}.${key}`,
    '移除可由唯一權威推導的舊副本',
  )
}

function deriveLegacyMoney(round: JsonRecord): void {
  if (
    typeof round.money === 'number'
    && Number.isFinite(round.money)
  ) {
    return
  }

  if (!isRecord(round.economyAudit)) {
    return
  }

  const {
    duesIncome,
    initialMoney,
    recruitmentSpending,
    stageRewardIncome,
  } = round.economyAudit

  if (
    typeof duesIncome === 'number'
    && Number.isFinite(duesIncome)
    && typeof initialMoney === 'number'
    && Number.isFinite(initialMoney)
    && typeof recruitmentSpending === 'number'
    && Number.isFinite(recruitmentSpending)
    && typeof stageRewardIncome === 'number'
    && Number.isFinite(stageRewardIncome)
  ) {
    round.money = initialMoney
      + duesIncome
      + stageRewardIncome
      - recruitmentSpending
  }
}

function normalizeCandidate(candidate: unknown): void {
  if (!isRecord(candidate)) {
    return
  }

  delete candidate.status
  delete candidate.recruitedAtRoundSeconds
  delete candidate.idleSinceRoundSeconds
}

function normalizeRecruitmentPhase(round: JsonRecord): void {
  if (
    !isRecord(round.recruitmentPhase)
    || !isRecord(round.recruitmentPhase.batch)
    || !Array.isArray(round.recruitmentPhase.batch.candidates)
  ) {
    return
  }

  round.recruitmentPhase.batch.candidates.forEach(
    normalizeCandidate,
  )
}

function normalizeFormation(formation: unknown): void {
  if (!isRecord(formation) || !Array.isArray(formation.slots)) {
    return
  }

  formation.slots.forEach((slot) => {
    if (isRecord(slot)) {
      delete slot.slotId
    }
  })
}

function normalizeFormations(round: JsonRecord): void {
  normalizeFormation(round.currentFormation)

  if (Array.isArray(round.formationTemplates)) {
    round.formationTemplates.forEach(normalizeFormation)
  }
}

function normalizeEnemy(
  enemy: unknown,
  path: string,
  repairs: SaveRepair[],
): void {
  if (!isRecord(enemy)) {
    return
  }

  const hasScalar =
    typeof enemy.statMultiplier === 'number'
    && Number.isFinite(enemy.statMultiplier)
  const scalar = hasScalar
      ? enemy.statMultiplier as number
      : 1
  const multipliers = isRecord(enemy.statMultipliers)
    ? enemy.statMultipliers
    : {}
  const hasCompleteMultipliers =
    typeof multipliers.health === 'number'
    && Number.isFinite(multipliers.health)
    && typeof multipliers.attack === 'number'
    && Number.isFinite(multipliers.attack)
    && typeof multipliers.defense === 'number'
    && Number.isFinite(multipliers.defense)

  enemy.statMultipliers = {
    health:
      typeof multipliers.health === 'number'
      && Number.isFinite(multipliers.health)
        ? multipliers.health
        : scalar,
    attack:
      typeof multipliers.attack === 'number'
      && Number.isFinite(multipliers.attack)
        ? multipliers.attack
        : scalar,
    defense:
      typeof multipliers.defense === 'number'
      && Number.isFinite(multipliers.defense)
        ? multipliers.defense
        : scalar,
  }

  if (!hasCompleteMultipliers) {
    repairs.push({
      path: `${path}.statMultipliers`,
      source: hasScalar ? 'migration' : 'safe_default',
      effect: hasScalar
        ? '將舊共用倍率遷移為逐屬性倍率'
        : '缺少敵人倍率時套用中立倍率 1',
      valueSummary: 'health、attack、defense 倍率',
    })
  }

  if (hasScalar) {
    addMigrationRepair(
      repairs,
      `${path}.statMultiplier`,
      '移除舊敵人共用倍率副本',
    )
  }
  delete enemy.statMultiplier
}

function normalizeStage(
  stage: unknown,
  path: string,
  repairs: SaveRepair[],
): void {
  if (!isRecord(stage)) {
    return
  }

  delete stage.bossDisplayName

  if (!Array.isArray(stage.nodes)) {
    return
  }

  stage.nodes.forEach((node, nodeIndex) => {
    if (
      !isRecord(node)
      || !isRecord(node.encounter)
      || !Array.isArray(node.encounter.enemies)
    ) {
      return
    }

    node.encounter.enemies.forEach((enemy, enemyIndex) => {
      normalizeEnemy(
        enemy,
        `${path}.nodes[${nodeIndex}]`
          + `.encounter.enemies[${enemyIndex}]`,
        repairs,
      )
    })
  })
}

function normalizeRoundMap(
  round: JsonRecord,
  repairs: SaveRepair[],
): void {
  if (!isRecord(round.roundMap)) {
    return
  }

  delete round.roundMap.finalMissionId

  if (Array.isArray(round.roundMap.sideStages)) {
    round.roundMap.sideStages.forEach((stage, index) => {
      normalizeStage(
        stage,
        `currentRound.roundMap.sideStages[${index}]`,
        repairs,
      )
    })
  }

  normalizeStage(
    round.roundMap.finalStage,
    'currentRound.roundMap.finalStage',
    repairs,
  )
}

function includeLegacyFinalCompletion(round: JsonRecord): void {
  if (
    round.isFinalMissionCompleted !== true
    || !Array.isArray(round.completedStageIds)
    || !isRecord(round.roundMap)
    || !isRecord(round.roundMap.finalStage)
    || typeof round.roundMap.finalStage.id !== 'string'
    || round.completedStageIds.includes(round.roundMap.finalStage.id)
  ) {
    return
  }

  round.completedStageIds.push(round.roundMap.finalStage.id)
}

function normalizeRound(
  round: JsonRecord,
  repairs: SaveRepair[],
): void {
  deriveLegacyMoney(round)
  includeLegacyFinalCompletion(round)
  normalizeLegacyRoundState(round)
  normalizeRecruitmentPhase(round)
  normalizeFormations(round)
  normalizeRoundMap(round, repairs)

  const legacyFields = [
    'economyAudit',
    'battleStatus',
    'battleOutcome',
    'battleSession',
    'selectedStageId',
    'isFinalStageUnlocked',
    'isFinalMissionCompleted',
  ] as const

  legacyFields.forEach((field) => {
    removeLegacyField(
      round,
      field,
      'currentRound',
      repairs,
    )
  })
}

function createMigrationFailure(
  code: string,
  actualValue: unknown,
  expected: string,
): SaveMigrationResult {
  return {
    ok: false,
    issues: [{
      severity: 'error',
      code,
      path: 'schemaVersion',
      actualValue,
      expected,
    }],
  }
}

export function migrateSaveDocument(
  input: unknown,
): SaveMigrationResult {
  if (!isRecord(input)) {
    return createMigrationFailure(
      'SAVE_DOCUMENT_INVALID',
      input,
      'a save document object',
    )
  }

  const document = cloneJsonValue(input) as JsonRecord
  const schemaVersion = Object.prototype.hasOwnProperty.call(
    document,
    'schemaVersion',
  )
    ? document.schemaVersion
    : 0

  if (
    schemaVersion !== 0
    && schemaVersion !== 1
    && schemaVersion !== 2
    && schemaVersion !== CURRENT_SAVE_SCHEMA_VERSION
  ) {
    return createMigrationFailure(
      'SAVE_SCHEMA_VERSION_UNSUPPORTED',
      schemaVersion,
      `schema version 0 through ${CURRENT_SAVE_SCHEMA_VERSION}`,
    )
  }

  const currentRound = isRecord(document.currentRound)
    ? document.currentRound
    : {}
  const repairs: SaveRepair[] = []

  if (
    (schemaVersion === 0 || schemaVersion === 1)
    && !Object.prototype.hasOwnProperty.call(
      currentRound,
      'nextChampionCandidate',
    )
  ) {
    currentRound.nextChampionCandidate = null
  }

  normalizeRound(currentRound, repairs)
  removeLegacyField(
    document,
    'contentVersions',
    '$',
    repairs,
  )
  document.schemaVersion = CURRENT_SAVE_SCHEMA_VERSION
  document.currentRound = currentRound

  return {
    ok: true,
    sourceSchemaVersion: schemaVersion,
    document: document as MigratedSaveCandidate,
    repairs,
    issues: [],
  }
}
