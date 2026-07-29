import type {
  SaveRepair,
} from '../saveTypes.ts'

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

function createStageDefaults(
  identifier: string,
): JsonRecord {
  return {
    id: identifier,
    blueprintId: identifier,
    displayName: '修復關卡',
    description: '',
    difficulty: 'low',
    warningLabel: '',
    challengeTags: [],
    rewardLabel: '',
    completionMoney: 0,
    entryNodeId: '',
    bossNodeId: '',
    nodes: [],
  }
}

function repairEnemy(
  value: unknown,
  path: string,
  index: number,
  repairs: SaveRepair[],
): JsonRecord {
  const defaults = {
    instanceId: `repaired-enemy-${index + 1}`,
    monsterId: 'moss_slime',
    positionRatio: 0.5,
    statMultipliers: {
      health: 1,
      attack: 1,
      defense: 1,
    },
    activeSkillLevel: 0,
    activeSkillBranch: null,
    passiveAbilities: [],
  }

  if (!isRecord(value)) {
    addRepair(repairs, path, defaults)
    return defaults
  }

  repairRecord(value, defaults, path, repairs)
  return value
}

function repairNode(
  value: unknown,
  path: string,
  index: number,
  repairs: SaveRepair[],
): JsonRecord {
  const node = isRecord(value)
    ? value
    : {
        id: `repaired-node-${index + 1}`,
        displayName: '修復節點',
        description: '',
        nextNodeIds: [],
        type: 'event',
      }

  if (!isRecord(value)) {
    addRepair(repairs, path, node)
  }

  repairRecord(node, {
    id: `repaired-node-${index + 1}`,
    displayName: '修復節點',
    description: '',
    nextNodeIds: [],
    type: 'event',
  }, path, repairs)

  if (
    node.type !== 'combat'
    && node.type !== 'elite'
    && node.type !== 'boss'
  ) {
    if (node.type !== 'event' && node.type !== 'treasure') {
      node.type = 'event'
      addRepair(repairs, `${path}.type`, 'event')
    }
    return node
  }

  const encounterPath = `${path}.encounter`
  const encounter = isRecord(node.encounter)
    ? node.encounter
    : {
        id: `${String(node.id)}-encounter`,
        displayName: '修復遭遇',
        challengeTags: [],
        enemies: [],
      }

  if (!isRecord(node.encounter)) {
    node.encounter = encounter
    addRepair(repairs, encounterPath, encounter)
  }

  repairRecord(encounter, {
    id: `${String(node.id)}-encounter`,
    displayName: '修復遭遇',
    challengeTags: [],
    enemies: [],
  }, encounterPath, repairs)
  encounter.enemies = (encounter.enemies as unknown[]).map(
    (enemy, enemyIndex) =>
      repairEnemy(
        enemy,
        `${encounterPath}.enemies[${enemyIndex}]`,
        enemyIndex,
        repairs,
      ),
  )
  repairRecord(node, {
    rewardOptionIds: [],
  }, path, repairs)

  return node
}

function repairStage(
  value: unknown,
  path: string,
  index: number,
  repairs: SaveRepair[],
): JsonRecord {
  const defaults = createStageDefaults(
    `repaired-stage-${index + 1}`,
  )
  const stage = isRecord(value) ? value : defaults

  if (!isRecord(value)) {
    addRepair(repairs, path, stage)
  }

  repairRecord(stage, defaults, path, repairs)
  stage.nodes = (stage.nodes as unknown[]).map(
    (node, nodeIndex) =>
      repairNode(
        node,
        `${path}.nodes[${nodeIndex}]`,
        nodeIndex,
        repairs,
      ),
  )

  return stage
}

function repairRoundMap(
  round: JsonRecord,
  repairs: SaveRepair[],
): void {
  if (!isRecord(round.roundMap)) {
    return
  }

  const map = round.roundMap
  repairRecord(map, {
    rulesVersion: 'round-level-v1',
    sideStages: [],
    finalStage: createStageDefaults('repaired-final-stage'),
  }, 'currentRound.roundMap', repairs)
  const sideStages = (map.sideStages as unknown[]).map(
    (stage, index) =>
      repairStage(
        stage,
        `currentRound.roundMap.sideStages[${index}]`,
        index,
        repairs,
      ),
  )
  map.sideStages = sideStages
  map.finalStage = repairStage(
    map.finalStage,
    'currentRound.roundMap.finalStage',
    sideStages.length,
    repairs,
  )
}

export function repairSavedSnapshots(
  document: JsonRecord,
  repairs: SaveRepair[],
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

  repairRoundMap(round, repairs)
}
