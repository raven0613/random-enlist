import {
  createDefaultChampionSnapshot,
} from '../../champion/championBattle.ts'
import {
  createEmptyFormation,
} from '../../combat/formation/formationOperations.ts'
import {
  generateRoundLevelMapRecord,
} from '../../levels/generateRoundLevelMap.ts'
import {
  CURRENT_SAVE_SCHEMA_VERSION,
  SAVE_DOCUMENT_FORMAT,
} from '../saveTypes.ts'
import type {
  MigratedSaveCandidate,
  SaveRepair,
} from '../saveTypes.ts'
import {
  createSavedFormation,
} from '../transforms/roundStateSaveTransforms.ts'
import type {
  SaveValidationDependencies,
} from '../validation/saveValidationTypes.ts'
import {
  repairSavedSnapshots,
} from './repairSavedSnapshots.ts'
import {
  repairRoundTransactions,
} from './repairRoundTransactions.ts'
import {
  compactRepairedDefaultChampion,
  isSavedDefaultChampionRecord,
  repairSavedDefaultChampion,
} from './repairSavedChampion.ts'

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object'
    && value !== null
    && !Array.isArray(value)
}
function hasOwn(record: JsonRecord, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(record, key)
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

function summarizeRepairValue(value: unknown): string {
  if (value === null) {
    return 'null'
  }

  if (Array.isArray(value)) {
    return `${value.length} 筆陣列資料`
  }

  if (isRecord(value)) {
    return `物件（${Object.keys(value).length} 個欄位）`
  }

  return String(value)
}

function addRepair(
  repairs: SaveRepair[],
  {
    path,
    source,
    effect,
    value,
  }: {
    readonly path: string
    readonly source: SaveRepair['source']
    readonly effect: string
    readonly value: unknown
  },
): void {
  repairs.push({
    path,
    source,
    effect,
    valueSummary: summarizeRepairValue(value),
  })
}

function isCompatiblePrimitive(
  value: unknown,
  defaultValue: unknown,
): boolean {
  if (typeof defaultValue === 'number') {
    return typeof value === 'number' && Number.isFinite(value)
  }

  if (typeof defaultValue === 'string') {
    return typeof value === 'string' && value.length > 0
  }

  return typeof value === typeof defaultValue
}

function repairFields({
  defaults,
  path,
  repairs,
  target,
}: {
  readonly defaults: JsonRecord
  readonly path: string
  readonly repairs: SaveRepair[]
  readonly target: JsonRecord
}): void {
  Object.entries(defaults).forEach(([key, defaultValue]) => {
    const fieldPath = path.length === 0
      ? key
      : `${path}.${key}`

    if (!hasOwn(target, key)) {
      target[key] = cloneJsonValue(defaultValue)
      addRepair(repairs, {
        path: fieldPath,
        source: 'version_default',
        effect: '補上此存檔版本的預設值',
        value: defaultValue,
      })
      return
    }

    const currentValue = target[key]

    if (Array.isArray(defaultValue)) {
      if (!Array.isArray(currentValue)) {
        target[key] = cloneJsonValue(defaultValue)
        addRepair(repairs, {
          path: fieldPath,
          source: 'safe_default',
          effect: '以安全陣列取代無法使用的欄位型別',
          value: defaultValue,
        })
      }
      return
    }

    if (isRecord(defaultValue)) {
      if (!isRecord(currentValue)) {
        target[key] = cloneJsonValue(defaultValue)
        addRepair(repairs, {
          path: fieldPath,
          source: 'safe_default',
          effect: '以安全物件取代無法使用的欄位型別',
          value: defaultValue,
        })
        return
      }

      repairFields({
        defaults: defaultValue,
        path: fieldPath,
        repairs,
        target: currentValue,
      })
      return
    }

    if (
      defaultValue !== null
      && !isCompatiblePrimitive(currentValue, defaultValue)
    ) {
      target[key] = cloneJsonValue(defaultValue)
      addRepair(repairs, {
        path: fieldPath,
        source: 'safe_default',
        effect: '以安全預設取代無法使用的欄位型別',
        value: defaultValue,
      })
    }
  })
}

function replaceWithSafeDefault(
  record: JsonRecord,
  key: string,
  value: unknown,
  path: string,
  repairs: SaveRepair[],
): void {
  record[key] = cloneJsonValue(value)
  addRepair(repairs, {
    path,
    source: 'safe_default',
    effect: '以可安全恢復的中立狀態取代不完整資料',
    value,
  })
}

function repairBattle(
  round: JsonRecord,
  repairs: SaveRepair[],
): void {
  if (!isRecord(round.battle)) {
    replaceWithSafeDefault(
      round,
      'battle',
      { status: 'preparing' },
      'currentRound.battle',
      repairs,
    )
    return
  }

  const battle = round.battle
  const hasValidSession =
    isRecord(battle.session)
    && (
      (
        battle.session.kind === 'encounter'
        && typeof battle.session.stageId === 'string'
        && typeof battle.session.nodeId === 'string'
      )
      || (
        battle.session.kind === 'champion'
        && isRecord(battle.session.challenger)
      )
    )
  const isValid =
    battle.status === 'preparing'
    || (
      battle.status === 'fighting'
      && hasValidSession
    )
    || (
      battle.status === 'finished'
      && hasValidSession
      && (
        battle.outcome === 'player_victory'
        || battle.outcome === 'player_defeat'
      )
    )

  if (!isValid) {
    replaceWithSafeDefault(
      round,
      'battle',
      { status: 'preparing' },
      'currentRound.battle',
      repairs,
    )
  }
}

function repairFusionPhase(
  round: JsonRecord,
  repairs: SaveRepair[],
): void {
  if (!isRecord(round.fusionPhase)) {
    replaceWithSafeDefault(
      round,
      'fusionPhase',
      { status: 'closed' },
      'currentRound.fusionPhase',
      repairs,
    )
    return
  }

  const phase = round.fusionPhase
  const isValid =
    phase.status === 'closed'
    || (
      phase.status === 'awaiting_new_skill_choice'
      && isRecord(phase.transaction)
    )
    || (
      phase.status === 'awaiting_active_skill_branch_choice'
      && (
        (
          phase.source === 'existing_character'
          && typeof phase.characterId === 'string'
        )
        || (
          phase.source === 'fusion'
          && isRecord(phase.transaction)
        )
      )
    )

  if (!isValid) {
    replaceWithSafeDefault(
      round,
      'fusionPhase',
      { status: 'closed' },
      'currentRound.fusionPhase',
      repairs,
    )
  }
}

function repairRecruitmentPhase(
  round: JsonRecord,
  repairs: SaveRepair[],
): void {
  if (!isRecord(round.recruitmentPhase)) {
    replaceWithSafeDefault(
      round,
      'recruitmentPhase',
      { status: 'closed' },
      'currentRound.recruitmentPhase',
      repairs,
    )
    return
  }

  const phase = round.recruitmentPhase
  const hasBatch =
    isRecord(phase.batch)
    && Array.isArray(phase.batch.candidates)
  const isValid =
    phase.status === 'closed'
    || (phase.status === 'choosing_candidate' && hasBatch)
    || (
      phase.status === 'choosing_replacement'
      && hasBatch
      && typeof phase.selectedCandidateId === 'string'
    )

  if (!isValid) {
    replaceWithSafeDefault(
      round,
      'recruitmentPhase',
      { status: 'closed' },
      'currentRound.recruitmentPhase',
      repairs,
    )
  }
}

function repairNullableRecords(
  round: JsonRecord,
  repairs: SaveRepair[],
): void {
  if (
    round.activeExpedition !== null
    && !isRecord(round.activeExpedition)
  ) {
    replaceWithSafeDefault(
      round,
      'activeExpedition',
      null,
      'currentRound.activeExpedition',
      repairs,
    )
  }

  if (
    round.nextChampionCandidate !== null
    && !isRecord(round.nextChampionCandidate)
  ) {
    replaceWithSafeDefault(
      round,
      'nextChampionCandidate',
      null,
      'currentRound.nextChampionCandidate',
      repairs,
    )
  }
}

function createRepairDefaults(
  candidate: MigratedSaveCandidate,
  dependencies: SaveValidationDependencies,
): JsonRecord {
  const roundSequence =
    typeof candidate.currentRound.roundSequence === 'number'
    && Number.isSafeInteger(candidate.currentRound.roundSequence)
    && candidate.currentRound.roundSequence >= 0
      ? candidate.currentRound.roundSequence
      : 0
  const money =
    typeof candidate.currentRound.money === 'number'
    && Number.isFinite(candidate.currentRound.money)
    && candidate.currentRound.money >= 0
      ? candidate.currentRound.money
      : dependencies.recruitmentConfig.initialMoney
  const createdAt =
    typeof candidate.createdAtEpochMilliseconds === 'number'
    && Number.isSafeInteger(candidate.createdAtEpochMilliseconds)
    && candidate.createdAtEpochMilliseconds >= 0
      ? candidate.createdAtEpochMilliseconds
      : 0
  const savedRoundMap = isRecord(candidate.currentRound.roundMap)
    ? candidate.currentRound.roundMap
    : generateRoundLevelMapRecord({
        content: dependencies.levelContent,
        monsters: dependencies.monsters,
        randomSource: () => 0,
      })
  const emptyFormation = createEmptyFormation({
    config: dependencies.formationConfig,
    formationId: 'current-formation',
    formationName:
      dependencies.formationConfig.defaultCurrentFormationName,
  })

  return {
    format: SAVE_DOCUMENT_FORMAT,
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    saveId: `repaired-save-${createdAt}`,
    revision: 0,
    createdAtEpochMilliseconds: createdAt,
    savedAtEpochMilliseconds: createdAt,
    gameVersion: 'legacy',
    champion: createDefaultChampionSnapshot(
      dependencies.championConfig,
    ),
    currentRound: {
      roundSequence,
      money,
      roundElapsedSeconds: 0,
      rosterCapacity:
        dependencies.recruitmentConfig.initialRosterCapacity,
      roster: [],
      purchasedRecruitmentBatchCount: 0,
      recruitmentPhase: {
        status: 'closed',
      },
      currentFormation: createSavedFormation(emptyFormation),
      formationTemplates: [],
      battle: {
        status: 'preparing',
      },
      fusionPhase: {
        status: 'closed',
      },
      roundMap: savedRoundMap,
      activeExpedition: null,
      completedStageIds: [],
      nextChampionCandidate: null,
    },
  }
}

export function repairSaveDocument(
  candidate: MigratedSaveCandidate,
  dependencies: SaveValidationDependencies,
): {
  readonly document: MigratedSaveCandidate
  readonly repairs: readonly SaveRepair[]
} {
  const document = cloneJsonValue(
    candidate,
  ) as MigratedSaveCandidate
  const repairs: SaveRepair[] = []
  const defaults = createRepairDefaults(document, dependencies)

  if (isSavedDefaultChampionRecord(document.champion)) {
    delete defaults.champion
    repairSavedDefaultChampion({
      dependencies,
      document,
      repairs,
    })
  }

  repairFields({
    defaults,
    path: '',
    repairs,
    target: document,
  })
  compactRepairedDefaultChampion(document, dependencies)
  repairBattle(document.currentRound, repairs)
  repairFusionPhase(document.currentRound, repairs)
  repairRecruitmentPhase(document.currentRound, repairs)
  repairNullableRecords(document.currentRound, repairs)
  repairSavedSnapshots(document, repairs, dependencies)
  repairRoundTransactions(document, repairs)

  return {
    document,
    repairs,
  }
}
