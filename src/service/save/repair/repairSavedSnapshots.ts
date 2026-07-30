import type {
  SaveRepair,
} from '../saveTypes.ts'
import type {
  SaveValidationDependencies,
} from '../validation/saveValidationTypes.ts'
import {
  repairRoundMapRecord,
} from './repairRoundMapRecord.ts'

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object'
    && value !== null
    && !Array.isArray(value)
}

function cloneValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(cloneValue)
  }

  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        cloneValue(entry),
      ]),
    )
  }

  return value
}

function summarize(value: unknown): string {
  if (value === null) {
    return 'null'
  }

  if (Array.isArray(value)) {
    return `${value.length} 筆陣列資料`
  }

  return isRecord(value)
    ? `物件（${Object.keys(value).length} 個欄位）`
    : String(value)
}

function addRepair(
  repairs: SaveRepair[],
  path: string,
  value: unknown,
): void {
  repairs.push({
    path,
    source: 'safe_default',
    effect: '補上已保存快照缺少或無法使用的欄位',
    valueSummary: summarize(value),
  })
}

function isCompatible(
  value: unknown,
  defaultValue: unknown,
): boolean {
  if (defaultValue === null) {
    return value === null
      || typeof value === 'string'
      || (
        typeof value === 'number'
        && Number.isFinite(value)
      )
  }

  if (Array.isArray(defaultValue)) {
    return Array.isArray(value)
  }

  if (isRecord(defaultValue)) {
    return isRecord(value)
  }

  if (typeof defaultValue === 'number') {
    return typeof value === 'number' && Number.isFinite(value)
  }

  if (typeof defaultValue === 'string') {
    return typeof value === 'string' && value.length > 0
  }

  return typeof value === typeof defaultValue
}

function repairRecord(
  record: JsonRecord,
  defaults: JsonRecord,
  path: string,
  repairs: SaveRepair[],
): void {
  Object.entries(defaults).forEach(([key, defaultValue]) => {
    const fieldPath = `${path}.${key}`
    const value = record[key]

    if (!isCompatible(value, defaultValue)) {
      record[key] = cloneValue(defaultValue)
      addRepair(repairs, fieldPath, defaultValue)
      return
    }

    if (isRecord(value) && isRecord(defaultValue)) {
      repairRecord(
        value,
        defaultValue,
        fieldPath,
        repairs,
      )
    }
  })
}

function createCharacterDefaults(
  identifier: string,
): JsonRecord {
  return {
    id: identifier,
    name: '未知角色',
    portraitId: 'ember',
    professionId: 'engineer',
    rarity: 'R',
    stats: {
      health: 1,
      attack: 0,
      defense: 0,
      attacksPerSecond: 0,
      movementSpeed: 0,
    },
    basicAttackId: 'slash',
    activeSkillId: 'rallying_call',
    activeSkillProgress: {
      level: 0,
      experience: 0,
      branch: null,
    },
    passiveAbilityId: 'robust_physique',
    passiveAbilityProgress: {
      level: 0,
      experience: 0,
    },
    lifetimeFusionExperienceReceived: 0,
  }
}

function repairCharacter(
  value: unknown,
  path: string,
  index: number,
  repairs: SaveRepair[],
  rosterCharacter: boolean,
): JsonRecord {
  const defaults = createCharacterDefaults(
    `repaired-character-${index + 1}`,
  )

  if (rosterCharacter) {
    Object.assign(defaults, {
      status: 'idle',
      recruitedAtRoundSeconds: 0,
      idleSinceRoundSeconds: null,
    })
  }

  if (!isRecord(value)) {
    addRepair(repairs, path, defaults)
    return defaults
  }

  repairRecord(value, defaults, path, repairs)
  return value
}

function repairCharacterArray(
  owner: JsonRecord,
  key: string,
  path: string,
  repairs: SaveRepair[],
  rosterCharacters: boolean,
): void {
  if (!Array.isArray(owner[key])) {
    owner[key] = []
    addRepair(repairs, path, [])
    return
  }

  owner[key] = owner[key].map((value, index) =>
    repairCharacter(
      value,
      `${path}[${index}]`,
      index,
      repairs,
      rosterCharacters,
    ),
  )
}

function repairFormation(
  value: unknown,
  path: string,
  repairs: SaveRepair[],
  index: number,
): JsonRecord {
  const formation = isRecord(value)
    ? value
    : {
        id: `repaired-formation-${index + 1}`,
        name: '修復編隊',
        slots: [],
      }

  if (!isRecord(value)) {
    addRepair(repairs, path, formation)
  }

  repairRecord(formation, {
    id: `repaired-formation-${index + 1}`,
    name: '修復編隊',
    slots: [],
  }, path, repairs)
  formation.slots = (formation.slots as unknown[]).flatMap(
    (slot, slotIndex) => {
      if (!isRecord(slot)) {
        addRepair(
          repairs,
          `${path}.slots[${slotIndex}]`,
          null,
        )
        return []
      }

      repairRecord(slot, {
        characterId: null,
        positionX: 0,
      }, `${path}.slots[${slotIndex}]`, repairs)
      return [slot]
    },
  )

  return formation
}

export function repairSavedSnapshots(
  document: JsonRecord,
  repairs: SaveRepair[],
  dependencies: SaveValidationDependencies,
): void {
  if (!isRecord(document.currentRound)) {
    return
  }

  const round = document.currentRound
  repairCharacterArray(
    round,
    'roster',
    'currentRound.roster',
    repairs,
    true,
  )

  if (
    isRecord(round.recruitmentPhase)
    && isRecord(round.recruitmentPhase.batch)
  ) {
    repairCharacterArray(
      round.recruitmentPhase.batch,
      'candidates',
      'currentRound.recruitmentPhase.batch.candidates',
      repairs,
      false,
    )
  }

  round.currentFormation = repairFormation(
    round.currentFormation,
    'currentRound.currentFormation',
    repairs,
    0,
  )

  if (Array.isArray(round.formationTemplates)) {
    round.formationTemplates = round.formationTemplates.map(
      (formation, index) =>
        repairFormation(
          formation,
          `currentRound.formationTemplates[${index}]`,
          repairs,
          index + 1,
        ),
    )
  }

  round.roundMap = repairRoundMapRecord({
    dependencies,
    repairs,
    value: round.roundMap,
  })
}
