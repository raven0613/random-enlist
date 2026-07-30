import type {
  ChampionConfig,
} from '../../../configs/champion/championConfig.ts'
import type {
  SaveRepair,
  SavedDefaultChampion,
} from '../saveTypes.ts'
import type {
  SaveValidationDependencies,
} from '../validation/saveValidationTypes.ts'

type JsonRecord = Record<string, unknown>

export function isSavedDefaultChampionRecord(
  value: unknown,
): value is JsonRecord {
  const isRecord = typeof value === 'object'
    && value !== null
    && !Array.isArray(value)

  return isRecord
    && (value as JsonRecord).source === 'default'
}

function resolveConfig(
  value: JsonRecord,
  dependencies: SaveValidationDependencies,
): ChampionConfig {
  const version = typeof value.rulesVersion === 'number'
    ? value.rulesVersion
    : Number.NaN
  const config = dependencies.championConfigVersions[version]

  return config
    && value.definitionId === config.defaultChampion.id
      ? config
      : dependencies.championConfig
}

function resolveNonNegativeInteger(
  value: unknown,
  fallback: number,
): number {
  return typeof value === 'number'
    && Number.isSafeInteger(value)
    && value >= 0
      ? value
      : fallback
}

export function repairSavedDefaultChampion({
  dependencies,
  document,
  repairs,
}: {
  readonly dependencies: SaveValidationDependencies
  readonly document: JsonRecord
  readonly repairs: SaveRepair[]
}): void {
  const current = document.champion as JsonRecord
  const config = resolveConfig(current, dependencies)
  const repaired: SavedDefaultChampion = {
    source: 'default',
    definitionId: config.defaultChampion.id,
    rulesVersion: config.rulesVersion,
    createdRoundSequence: resolveNonNegativeInteger(
      current.createdRoundSequence,
      config.defaultChampion.createdRoundSequence,
    ),
    roundsDefended: resolveNonNegativeInteger(
      current.roundsDefended,
      config.defaultChampion.roundsDefended,
    ),
  }

  if (
    current.definitionId !== repaired.definitionId
    || current.rulesVersion !== repaired.rulesVersion
    || current.createdRoundSequence
      !== repaired.createdRoundSequence
    || current.roundsDefended !== repaired.roundsDefended
    || Object.keys(current).length !== Object.keys(repaired).length
  ) {
    repairs.push({
      path: 'champion',
      source: 'safe_default',
      effect: '以版本化預設冠軍定義修復引用與動態資料',
      valueSummary: repaired.definitionId,
    })
  }

  document.champion = repaired
}

export function compactRepairedDefaultChampion(
  document: JsonRecord,
  dependencies: SaveValidationDependencies,
): void {
  if (
    typeof document.champion !== 'object'
    || document.champion === null
    || Array.isArray(document.champion)
  ) {
    return
  }

  const champion = document.champion as JsonRecord
  const config = Object.values(
    dependencies.championConfigVersions,
  ).find(
    ({ defaultChampion }) =>
      defaultChampion.id === champion.id,
  )

  if (!config) {
    return
  }

  document.champion = {
    source: 'default',
    definitionId: config.defaultChampion.id,
    rulesVersion: config.rulesVersion,
    createdRoundSequence: resolveNonNegativeInteger(
      champion.createdRoundSequence,
      config.defaultChampion.createdRoundSequence,
    ),
    roundsDefended: resolveNonNegativeInteger(
      champion.roundsDefended,
      config.defaultChampion.roundsDefended,
    ),
  } satisfies SavedDefaultChampion
}
