import {
  generateRoundLevelMapRecord,
} from '../../levels/generateRoundLevelMap.ts'
import type {
  GeneratedEncounterRecord,
  GeneratedStageRecord,
  LevelContentConfig,
  LevelEncounterTemplate,
  LevelStageBlueprint,
  RoundLevelMapRecord,
  RouteTemplate,
} from '../../levels/levelTypes.ts'
import type {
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

function summarize(value: unknown): string {
  if (Array.isArray(value)) {
    return `${value.length} 筆陣列資料`
  }

  return String(value)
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
    valueSummary: summarize(value),
  })
}

function resolveAllowedString({
  fallback,
  path,
  repairs,
  value,
  isAllowed,
}: {
  readonly fallback: string
  readonly path: string
  readonly repairs: SaveRepair[]
  readonly value: unknown
  readonly isAllowed: (candidate: string) => boolean
}): string {
  if (typeof value === 'string' && isAllowed(value)) {
    return value
  }

  addRepair(
    repairs,
    path,
    fallback,
    '以版本化靜態定義中的安全 ID 修復',
  )
  return fallback
}

function getContent(
  map: JsonRecord,
  dependencies: SaveValidationDependencies,
  repairs: SaveRepair[],
): LevelContentConfig {
  if (
    typeof map.rulesVersion === 'string'
    && dependencies.levelContentVersions[map.rulesVersion]
  ) {
    return dependencies.levelContentVersions[
      map.rulesVersion
    ] as LevelContentConfig
  }

  addRepair(
    repairs,
    'currentRound.roundMap.rulesVersion',
    dependencies.levelContent.rules.rulesVersion,
    '找不到內容版本時改用目前安全版本',
  )
  return dependencies.levelContent
}

function getRoute(
  content: LevelContentConfig,
  routeId: string,
): RouteTemplate {
  const route = content.routeTemplates.find(
    ({ id }) => id === routeId,
  )

  if (!route) {
    throw new Error(`Unknown fallback route ${routeId}`)
  }

  return route
}

function getAllowedTemplates(
  content: LevelContentConfig,
  encounterTemplateIds: readonly string[],
  nodeType: 'combat' | 'elite',
): readonly LevelEncounterTemplate[] {
  return content.encounterTemplates.filter(
    (template) =>
      encounterTemplateIds.includes(template.id)
      && template.allowedNodeTypes.includes(nodeType),
  )
}

function getFallbackRewardIds(
  content: LevelContentConfig,
): readonly string[] {
  return content.expeditionAbilities
    .slice(0, content.rules.rewardChoiceCount)
    .map(({ id }) => id)
}

function repairRewardIds({
  content,
  path,
  repairs,
  value,
}: {
  readonly content: LevelContentConfig
  readonly path: string
  readonly repairs: SaveRepair[]
  readonly value: unknown
}): readonly string[] {
  const knownIds = new Set(
    content.expeditionAbilities.map(({ id }) => id),
  )
  const values = Array.isArray(value)
    ? value.filter(
        (entry): entry is string =>
          typeof entry === 'string'
          && knownIds.has(entry),
      )
    : []
  const uniqueValues = [...new Set(values)]

  if (
    uniqueValues.length === content.rules.rewardChoiceCount
  ) {
    return uniqueValues
  }

  const repaired = [
    ...uniqueValues,
    ...getFallbackRewardIds(content).filter(
      (id) => !uniqueValues.includes(id),
    ),
  ].slice(0, content.rules.rewardChoiceCount)
  addRepair(
    repairs,
    path,
    repaired,
    '修復缺少、重複或未知的固定獎勵 ID',
  )
  return repaired
}

function repairEncounter({
  content,
  encounterTemplateIds,
  input,
  nodeId,
  nodeType,
  path,
  repairs,
}: {
  readonly content: LevelContentConfig
  readonly encounterTemplateIds: readonly string[]
  readonly input: JsonRecord | null
  readonly nodeId: string
  readonly nodeType: 'combat' | 'elite'
  readonly path: string
  readonly repairs: SaveRepair[]
}): GeneratedEncounterRecord {
  const templates = getAllowedTemplates(
    content,
    encounterTemplateIds,
    nodeType,
  )
  const fallbackTemplate = templates[0]

  if (!fallbackTemplate) {
    throw new Error(
      `No ${nodeType} encounter template for node ${nodeId}`,
    )
  }

  const templateId = resolveAllowedString({
    fallback: fallbackTemplate.id,
    path: `${path}.encounterTemplateId`,
    repairs,
    value: input?.encounterTemplateId,
    isAllowed: (candidate) =>
      templates.some(({ id }) => id === candidate),
  })
  const template = templates.find(
    ({ id }) => id === templateId,
  ) ?? fallbackTemplate
  const inputMonsterIds = Array.isArray(input?.monsterIds)
    ? input.monsterIds
    : []
  const monsterIds = template.slots.map((slot, index) =>
    resolveAllowedString({
      fallback: slot.monsterIds[0] as string,
      path: `${path}.monsterIds[${index}]`,
      repairs,
      value: inputMonsterIds[index],
      isAllowed: (candidate) =>
        slot.monsterIds.some((id) => id === candidate),
    })
  )

  return {
    nodeId,
    encounterTemplateId: template.id,
    monsterIds,
    rewardOptionIds: repairRewardIds({
      content,
      path: `${path}.rewardOptionIds`,
      repairs,
      value: input?.rewardOptionIds,
    }),
  }
}

interface StageDefinition {
  readonly blueprintId: string
  readonly routeTemplateIds: readonly string[]
  readonly encounterTemplateIds: readonly string[]
}

function repairStage({
  content,
  definition,
  input,
  path,
  repairs,
}: {
  readonly content: LevelContentConfig
  readonly definition: StageDefinition
  readonly input: unknown
  readonly path: string
  readonly repairs: SaveRepair[]
}): GeneratedStageRecord {
  const record = isRecord(input) ? input : {}
  const fallbackRouteId = definition.routeTemplateIds[0]

  if (!fallbackRouteId) {
    throw new Error(
      `Stage ${definition.blueprintId} has no route`,
    )
  }

  const routeTemplateId = resolveAllowedString({
    fallback: fallbackRouteId,
    path: `${path}.routeTemplateId`,
    repairs,
    value: record.routeTemplateId,
    isAllowed: (candidate) =>
      definition.routeTemplateIds.includes(candidate)
      && content.routeTemplates.some(
        ({ id }) => id === candidate,
      ),
  })
  const route = getRoute(content, routeTemplateId)
  const inputEncounters = Array.isArray(record.encounters)
    ? record.encounters.filter(isRecord)
    : []
  const encounters = route.nodes.flatMap((node, nodeIndex) => {
    if (node.type !== 'combat' && node.type !== 'elite') {
      return []
    }

    const encounterIndex = inputEncounters.findIndex(
      ({ nodeId }) => nodeId === node.id,
    )
    const inputEncounter = encounterIndex >= 0
      ? inputEncounters[encounterIndex] as JsonRecord
      : null
    const pathIndex = encounterIndex >= 0
      ? encounterIndex
      : nodeIndex

    return [repairEncounter({
      content,
      encounterTemplateIds: definition.encounterTemplateIds,
      input: inputEncounter,
      nodeId: node.id,
      nodeType: node.type,
      path: `${path}.encounters[${pathIndex}]`,
      repairs,
    })]
  })

  return {
    blueprintId: definition.blueprintId,
    routeTemplateId,
    encounters,
  }
}

function getSideDefinition(
  input: unknown,
  fallback: GeneratedStageRecord,
  content: LevelContentConfig,
  usedBlueprintIds: Set<string>,
): LevelStageBlueprint {
  const inputBlueprintId =
    isRecord(input) && typeof input.blueprintId === 'string'
      ? input.blueprintId
      : fallback.blueprintId
  const blueprint = content.stageBlueprints.find(
    ({ id }) =>
      id === inputBlueprintId
      && !usedBlueprintIds.has(id),
  ) ?? content.stageBlueprints.find(
    ({ id }) =>
      id === fallback.blueprintId
      && !usedBlueprintIds.has(id),
  ) ?? content.stageBlueprints.find(
    ({ id }) => !usedBlueprintIds.has(id),
  )

  if (!blueprint) {
    throw new Error('No safe side-stage blueprint is available')
  }

  usedBlueprintIds.add(blueprint.id)
  return blueprint
}

export function repairRoundMapRecord({
  dependencies,
  repairs,
  value,
}: {
  readonly dependencies: SaveValidationDependencies
  readonly repairs: SaveRepair[]
  readonly value: unknown
}): RoundLevelMapRecord {
  const map = isRecord(value) ? value : {}
  const content = getContent(map, dependencies, repairs)
  const fallback = generateRoundLevelMapRecord({
    content,
    monsters: dependencies.monsters,
    randomSource: () => 0,
  })
  const inputSideStages = Array.isArray(map.sideStages)
    ? map.sideStages
    : []
  const usedBlueprintIds = new Set<string>()
  const sideStages = fallback.sideStages.map(
    (fallbackStage, index) => {
      const input = inputSideStages[index]
      const blueprint = getSideDefinition(
        input,
        fallbackStage,
        content,
        usedBlueprintIds,
      )

      if (
        !isRecord(input)
        || input.blueprintId !== blueprint.id
      ) {
        addRepair(
          repairs,
          `currentRound.roundMap.sideStages[${index}]`
            + '.blueprintId',
          blueprint.id,
          '修復缺少、重複或未知的關卡藍圖 ID',
        )
      }

      return repairStage({
        content,
        definition: {
          blueprintId: blueprint.id,
          routeTemplateIds: blueprint.routeTemplateIds,
          encounterTemplateIds:
            blueprint.encounterTemplateIds,
        },
        input,
        path: `currentRound.roundMap.sideStages[${index}]`,
        repairs,
      })
    },
  )

  return {
    rulesVersion: content.rules.rulesVersion,
    sideStages,
    finalStage: repairStage({
      content,
      definition: {
        blueprintId: content.finalMission.id,
        routeTemplateIds: [
          content.finalMission.routeTemplateId,
        ],
        encounterTemplateIds:
          content.finalMission.encounterTemplateIds,
      },
      input: map.finalStage,
      path: 'currentRound.roundMap.finalStage',
      repairs,
    }),
  }
}
