import {
  createDefaultChampionSnapshot,
} from '../../champion/championBattle.ts'
import {
  createEmptyFormation,
} from '../../combat/formation/formationOperations.ts'
import {
  calculateAuditedMoney,
  createEconomyAudit,
} from '../../economy/economyAudit.ts'
import {
  generateRoundLevelMap,
} from '../../levels/generateRoundLevelMap.ts'
import {
  CURRENT_SAVE_SCHEMA_VERSION,
  SAVE_DOCUMENT_FORMAT,
} from '../saveTypes.ts'
import type {
  MigratedSaveCandidateV2,
  SaveRepair,
} from '../saveTypes.ts'
import type {
  SaveValidationDependencies,
} from '../validation/saveValidationTypes.ts'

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

function addRepair(
  repairs: SaveRepair[],
  repair: SaveRepair,
): void {
  repairs.push(repair)
}

function summarizeRepairValue(value: unknown): string {
  if (value === null) {
    return 'null'
  }

  if (Array.isArray(value)) {
    return `空陣列或 ${value.length} 筆陣列資料`
  }

  if (isRecord(value)) {
    return `物件（${Object.keys(value).length} 個欄位）`
  }

  return String(value)
}

function deriveAuditedMoney(value: unknown): number | null {
  if (!isRecord(value)) {
    return null
  }

  const {
    duesIncome,
    initialMoney,
    recruitmentSpending,
    stageRewardIncome,
  } = value

  if (
    typeof duesIncome !== 'number'
    || !Number.isFinite(duesIncome)
    || typeof initialMoney !== 'number'
    || !Number.isFinite(initialMoney)
    || typeof recruitmentSpending !== 'number'
    || !Number.isFinite(recruitmentSpending)
    || typeof stageRewardIncome !== 'number'
    || !Number.isFinite(stageRewardIncome)
  ) {
    return null
  }

  return calculateAuditedMoney({
    duesIncome,
    initialMoney,
    recruitmentSpending,
    stageRewardIncome,
  })
}

function fillMissingFields({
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
        valueSummary: summarizeRepairValue(defaultValue),
      })
      return
    }

    if (isRecord(target[key]) && isRecord(defaultValue)) {
      fillMissingFields({
        defaults: defaultValue,
        path: fieldPath,
        repairs,
        target: target[key],
      })
    }
  })
}

function repairEncounterEnemies(
  round: JsonRecord,
  repairs: SaveRepair[],
): void {
  if (!isRecord(round.roundMap)) {
    return
  }

  const stages = [
    ...(Array.isArray(round.roundMap.sideStages)
      ? round.roundMap.sideStages.map((stage, index) => ({
          path: `currentRound.roundMap.sideStages[${index}]`,
          stage,
        }))
      : []),
    {
      path: 'currentRound.roundMap.finalStage',
      stage: round.roundMap.finalStage,
    },
  ]

  stages.forEach(({ path: stagePath, stage }) => {
    if (!isRecord(stage) || !Array.isArray(stage.nodes)) {
      return
    }

    stage.nodes.forEach((node, nodeIndex) => {
      if (!isRecord(node) || !isRecord(node.encounter)
        || !Array.isArray(node.encounter.enemies)) {
        return
      }

      node.encounter.enemies.forEach((enemy, enemyIndex) => {
        if (!isRecord(enemy) || hasOwn(enemy, 'statMultiplier')) {
          return
        }

        const healthMultiplier =
          isRecord(enemy.statMultipliers)
          && typeof enemy.statMultipliers.health === 'number'
          && Number.isFinite(enemy.statMultipliers.health)
          && enemy.statMultipliers.health > 0
            ? enemy.statMultipliers.health
            : null
        const enemyPath =
          `${stagePath}.nodes[${nodeIndex}]`
          + `.encounter.enemies[${enemyIndex}].statMultiplier`

        enemy.statMultiplier = healthMultiplier ?? 1
        addRepair(repairs, {
          path: enemyPath,
          source:
            healthMultiplier === null
              ? 'safe_default'
              : 'derived',
          effect:
            healthMultiplier === null
              ? '缺少新舊倍率時套用中性倍率 1'
              : '由生命倍率補回舊版共用倍率',
          valueSummary: String(healthMultiplier ?? 1),
        })
      })
    })
  })
}

function createRepairDefaults(
  candidate: MigratedSaveCandidateV2,
  dependencies: SaveValidationDependencies,
): JsonRecord {
  const roundSequence =
    typeof candidate.currentRound.roundSequence === 'number'
    && Number.isSafeInteger(
      candidate.currentRound.roundSequence,
    )
    && candidate.currentRound.roundSequence >= 0
      ? candidate.currentRound.roundSequence
      : 0
  const auditedMoney = deriveAuditedMoney(
    candidate.currentRound.economyAudit,
  )
  const money =
    typeof candidate.currentRound.money === 'number'
    && Number.isFinite(candidate.currentRound.money)
    && candidate.currentRound.money >= 0
      ? candidate.currentRound.money
      : auditedMoney !== null && auditedMoney >= 0
        ? auditedMoney
        : dependencies.recruitmentConfig.initialMoney
  const roundMap = hasOwn(
    candidate.currentRound,
    'roundMap',
  )
    ? candidate.currentRound.roundMap
    : generateRoundLevelMap({
        content: dependencies.levelContent,
        monsters: dependencies.monsters,
        randomSource: () => 0,
      })
  const createdAt =
    typeof candidate.createdAtEpochMilliseconds === 'number'
    && Number.isSafeInteger(
      candidate.createdAtEpochMilliseconds,
    )
    && candidate.createdAtEpochMilliseconds >= 0
      ? candidate.createdAtEpochMilliseconds
      : (
          typeof candidate.savedAtEpochMilliseconds === 'number'
          && Number.isSafeInteger(
            candidate.savedAtEpochMilliseconds,
          )
          && candidate.savedAtEpochMilliseconds >= 0
            ? candidate.savedAtEpochMilliseconds
            : 0
        )

  return {
    format: SAVE_DOCUMENT_FORMAT,
    schemaVersion: CURRENT_SAVE_SCHEMA_VERSION,
    saveId: `repaired-save-${createdAt}`,
    revision: 0,
    createdAtEpochMilliseconds: createdAt,
    savedAtEpochMilliseconds: createdAt,
    gameVersion: 'legacy',
    contentVersions: {
      levelRulesVersion:
        isRecord(candidate.currentRound.roundMap)
        && typeof candidate.currentRound.roundMap
          .rulesVersion === 'string'
          ? candidate.currentRound.roundMap.rulesVersion
          : dependencies.levelContent.rules.rulesVersion,
      championRulesVersion:
        isRecord(candidate.champion)
        && typeof candidate.champion.rulesVersion === 'number'
          ? candidate.champion.rulesVersion
          : dependencies.championConfig.rulesVersion,
    },
    champion: createDefaultChampionSnapshot(
      dependencies.championConfig,
    ),
    currentRound: {
      roundSequence,
      money,
      economyAudit: hasOwn(
        candidate.currentRound,
        'economyAudit',
      )
        ? createEconomyAudit(money)
        : {
            ...createEconomyAudit(money),
            legacyBaseline: true,
          },
      roundElapsedSeconds: 0,
      rosterCapacity:
        dependencies.recruitmentConfig.initialRosterCapacity,
      roster: [],
      purchasedRecruitmentBatchCount: 0,
      recruitmentPhase: {
        status: 'closed',
      },
      currentFormation: createEmptyFormation({
        config: dependencies.formationConfig,
        formationId: 'current-formation',
        formationName:
          dependencies.formationConfig
            .defaultCurrentFormationName,
      }),
      formationTemplates: [],
      battleStatus: 'preparing',
      battleOutcome: null,
      battleSession: null,
      fusionPhase: {
        status: 'closed',
      },
      roundMap,
      selectedStageId: null,
      activeExpedition: null,
      completedStageIds: [],
      isFinalStageUnlocked: false,
      isFinalMissionCompleted: false,
      nextChampionCandidate: null,
    },
  }
}

export function repairSaveDocument(
  candidate: MigratedSaveCandidateV2,
  dependencies: SaveValidationDependencies,
): {
  readonly document: MigratedSaveCandidateV2
  readonly repairs: readonly SaveRepair[]
} {
  const document = cloneJsonValue(
    candidate,
  ) as MigratedSaveCandidateV2
  const repairs: SaveRepair[] = []
  const defaults = createRepairDefaults(document, dependencies)

  fillMissingFields({
    defaults,
    path: '',
    repairs,
    target: document,
  })
  repairEncounterEnemies(document.currentRound, repairs)

  return {
    document,
    repairs,
  }
}
