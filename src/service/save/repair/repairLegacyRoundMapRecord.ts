import type {
  MonsterConfig,
} from '../../../configs/combat/monsters.ts'
import {
  createLegacyEncounterSlotId,
  LEGACY_ENCOUNTER_WAVE_ID,
} from '../../levels/legacy/legacyEncounterRecord.ts'
import type {
  LegacyFinalMissionConfig,
  LegacyLevelContentConfig,
  LegacyLevelStageBlueprint,
} from '../../levels/legacy/legacyLevelTypes.ts'
import type {
  GeneratedEncounterRecord,
  GeneratedStageRecord,
  RoundLevelMapRecord,
  RouteTemplate,
} from '../../levels/levelTypes.ts'
import type {
  SaveRepair,
} from '../saveTypes.ts'

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object'
    && value !== null
    && !Array.isArray(value)
}

function addRepair(
  repairs: SaveRepair[],
  path: string,
  value: unknown,
  effect: string,
): void {
  repairs.push({
    path,
    source: 'safe_default',
    effect,
    valueSummary: Array.isArray(value)
      ? `${value.length} 筆陣列資料`
      : String(value),
  })
}

function getSavedEncounter(
  stage: JsonRecord,
  nodeId: string,
): JsonRecord | null {
  const compact = Array.isArray(stage.encounters)
    ? stage.encounters.find(
        (entry) => isRecord(entry) && entry.nodeId === nodeId,
      )
    : null

  if (isRecord(compact)) {
    return compact
  }

  const expanded = Array.isArray(stage.nodes)
    ? stage.nodes.find(
        (entry) => isRecord(entry) && entry.id === nodeId,
      )
    : null

  return isRecord(expanded) ? expanded : null
}

function getSavedMonsterIds(input: JsonRecord | null): string[] {
  if (!input) {
    return []
  }

  if (Array.isArray(input.monsterIds)) {
    return input.monsterIds.filter(
      (id): id is string => typeof id === 'string',
    )
  }

  if (Array.isArray(input.waves)) {
    return input.waves.flatMap((wave) => {
      if (!isRecord(wave)) {
        return []
      }

      if (Array.isArray(wave.slots)) {
        return wave.slots.flatMap((slot) =>
          isRecord(slot) && typeof slot.monsterId === 'string'
            ? [slot.monsterId]
            : []
        )
      }

      return Array.isArray(wave.enemies)
        ? wave.enemies.flatMap((enemy) =>
            isRecord(enemy) && typeof enemy.monsterId === 'string'
              ? [enemy.monsterId]
              : []
          )
        : []
    })
  }

  if (isRecord(input.encounter)) {
    return getSavedMonsterIds(input.encounter)
  }

  return Array.isArray(input.enemies)
    ? input.enemies.flatMap((enemy) =>
        isRecord(enemy) && typeof enemy.monsterId === 'string'
          ? [enemy.monsterId]
          : []
      )
    : []
}

function getRewardIds(
  input: JsonRecord | null,
  content: LegacyLevelContentConfig,
): string[] {
  const knownIds = new Set(
    content.expeditionAbilities.map(({ id }) => id),
  )
  const saved = Array.isArray(input?.rewardOptionIds)
    ? input.rewardOptionIds.filter(
        (id): id is string =>
          typeof id === 'string' && knownIds.has(id),
      )
    : []

  return [
    ...new Set([
      ...saved,
      ...content.expeditionAbilities.map(({ id }) => id),
    ]),
  ].slice(0, content.rules.rewardChoiceCount)
}

function getRoute(
  content: LegacyLevelContentConfig,
  definition: LegacyLevelStageBlueprint | LegacyFinalMissionConfig,
  stage: JsonRecord,
  path: string,
  repairs: SaveRepair[],
): RouteTemplate {
  const allowedRouteIds = 'routeTemplateIds' in definition
    ? definition.routeTemplateIds
    : [definition.routeTemplateId]
  const savedRouteId = stage.routeTemplateId
  const route = content.routeTemplates.find(
    ({ id }) => id === savedRouteId && allowedRouteIds.includes(id),
  ) ?? content.routeTemplates.find(
    ({ id }) => id === allowedRouteIds[0],
  )

  if (!route) {
    throw new Error(`Legacy stage ${definition.id} has no route`)
  }

  if (savedRouteId !== route.id) {
    addRepair(
      repairs,
      `${path}.routeTemplateId`,
      route.id,
      '以封存 v1 關卡定義修復路線 ID',
    )
  }

  return route
}

function repairLegacyEncounter({
  content,
  definition,
  input,
  monsters,
  nodeId,
  nodeType,
  path,
  repairs,
}: {
  readonly content: LegacyLevelContentConfig
  readonly definition: LegacyLevelStageBlueprint | LegacyFinalMissionConfig
  readonly input: JsonRecord | null
  readonly monsters: readonly MonsterConfig[]
  readonly nodeId: string
  readonly nodeType: 'combat' | 'elite'
  readonly path: string
  readonly repairs: SaveRepair[]
}): GeneratedEncounterRecord {
  const savedTemplateId = input?.encounterTemplateId
  const template = content.encounterTemplates.find(
    ({ allowedNodeTypes, id }) =>
      id === savedTemplateId
      && definition.encounterTemplateIds.includes(id)
      && allowedNodeTypes.includes(nodeType),
  ) ?? content.encounterTemplates.find(
    ({ allowedNodeTypes, id }) =>
      definition.encounterTemplateIds.includes(id)
      && allowedNodeTypes.includes(nodeType),
  )

  if (!template) {
    throw new Error(
      `Legacy stage ${definition.id} node ${nodeId} has no encounter`,
    )
  }

  if (savedTemplateId !== template.id) {
    addRepair(
      repairs,
      `${path}.encounterTemplateId`,
      template.id,
      '以封存 v1 遭遇集合修復模板 ID',
    )
  }

  const knownMonsterIds = new Set(monsters.map(({ id }) => id))
  const savedMonsterIds = getSavedMonsterIds(input)
  const slots = template.slots.map((slot, index) => {
    const savedMonsterId = savedMonsterIds[index]
    const monsterId = savedMonsterId
      && knownMonsterIds.has(savedMonsterId)
      && slot.monsterIds.some(
        (monsterId) => monsterId === savedMonsterId,
      )
        ? savedMonsterId
        : slot.monsterIds.find((id) => knownMonsterIds.has(id))

    if (!monsterId) {
      throw new Error(
        `Legacy encounter ${template.id} slot ${index + 1} has no monster`,
      )
    }

    if (savedMonsterId !== monsterId) {
      addRepair(
        repairs,
        `${path}.waves[0].slots[${index}].monsterId`,
        monsterId,
        '以封存 v1 槽位候選修復怪物 ID',
      )
    }

    return {
      slotId: createLegacyEncounterSlotId(index),
      monsterId,
    }
  })

  return {
    nodeId,
    encounterTemplateId: template.id,
    waves: [{ waveId: LEGACY_ENCOUNTER_WAVE_ID, slots }],
    rewardOptionIds: getRewardIds(input, content),
  }
}

function createLegacyBossEncounter(
  definition: LegacyLevelStageBlueprint | LegacyFinalMissionConfig,
  nodeId: string,
): GeneratedEncounterRecord {
  const monsterIds = [
    definition.bossMonsterId,
    ...definition.bossGuardMonsterIds,
  ]

  return {
    nodeId,
    encounterTemplateId: `legacy-boss:${definition.id}`,
    waves: [{
      waveId: LEGACY_ENCOUNTER_WAVE_ID,
      slots: monsterIds.map((monsterId, index) => ({
        slotId: createLegacyEncounterSlotId(index),
        monsterId,
      })),
    }],
    rewardOptionIds: [],
  }
}

function repairLegacyStage({
  content,
  definition,
  input,
  monsters,
  path,
  repairs,
}: {
  readonly content: LegacyLevelContentConfig
  readonly definition: LegacyLevelStageBlueprint | LegacyFinalMissionConfig
  readonly input: unknown
  readonly monsters: readonly MonsterConfig[]
  readonly path: string
  readonly repairs: SaveRepair[]
}): GeneratedStageRecord {
  const stage = isRecord(input) ? input : {}
  const route = getRoute(content, definition, stage, path, repairs)

  return {
    blueprintId: definition.id,
    routeTemplateId: route.id,
    encounters: route.nodes.flatMap((node, nodeIndex) => {
      if (node.type === 'event' || node.type === 'treasure') {
        return []
      }
      if (node.type === 'boss') {
        return [createLegacyBossEncounter(definition, node.id)]
      }

      return [repairLegacyEncounter({
        content,
        definition,
        input: getSavedEncounter(stage, node.id),
        monsters,
        nodeId: node.id,
        nodeType: node.type,
        path: `${path}.encounters[${nodeIndex}]`,
        repairs,
      })]
    }),
  }
}

function getFallbackSideStages(
  content: LegacyLevelContentConfig,
): readonly LegacyLevelStageBlueprint[] {
  return content.rules.difficultyOrder.flatMap((difficulty) =>
    content.stageBlueprints
      .filter((stage) => stage.difficulty === difficulty)
      .slice(0, content.rules.sideStageQuota[difficulty])
  )
}

export function repairLegacyRoundMapRecord({
  content,
  monsters,
  repairs,
  value,
}: {
  readonly content: LegacyLevelContentConfig
  readonly monsters: readonly MonsterConfig[]
  readonly repairs: SaveRepair[]
  readonly value: unknown
}): RoundLevelMapRecord {
  const map = isRecord(value) ? value : {}
  const inputSideStages = Array.isArray(map.sideStages)
    ? map.sideStages
    : []
  const usedIds = new Set<string>()
  const fallbackStages = getFallbackSideStages(content)
  const sideStages = fallbackStages.map((fallback, index) => {
    const input = inputSideStages[index]
    const savedId = isRecord(input) ? input.blueprintId : null
    const savedDefinition = content.stageBlueprints.find(
      ({ id }) => id === savedId && !usedIds.has(id),
    )
    const definition = savedDefinition
      ?? content.stageBlueprints.find(
        ({ id, difficulty }) =>
          difficulty === fallback.difficulty
          && !usedIds.has(id),
      )
      ?? fallback
    usedIds.add(definition.id)

    return repairLegacyStage({
      content,
      definition,
      input,
      monsters,
      path: `currentRound.roundMap.sideStages[${index}]`,
      repairs,
    })
  })

  return {
    rulesVersion: content.rules.rulesVersion,
    sideStages,
    finalStage: repairLegacyStage({
      content,
      definition: content.finalMission,
      input: map.finalStage,
      monsters,
      path: 'currentRound.roundMap.finalStage',
      repairs,
    }),
  }
}
