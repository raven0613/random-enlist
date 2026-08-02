import {
  generateRoundLevelMapRecord,
} from '../../levels/generateRoundLevelMap.ts'
import type {
  GeneratedEncounterRecord,
  GeneratedStageRecord,
  LevelContentConfig,
  LevelStageBlueprint,
  RoundLevelMapRecord,
  RouteTemplate,
  StageNodeEncounterConfig,
} from '../../levels/levelTypes.ts'
import {
  isLegacyLevelContent,
} from '../../levels/legacy/legacyLevelTypes.ts'
import type {
  VersionedLevelContentConfig,
} from '../../levels/legacy/legacyLevelTypes.ts'
import type {
  SaveRepair,
} from '../saveTypes.ts'
import type {
  SaveValidationDependencies,
} from '../validation/saveValidationTypes.ts'
import {
  repairLegacyRoundMapRecord,
} from './repairLegacyRoundMapRecord.ts'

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
): VersionedLevelContentConfig {
  if (
    typeof map.rulesVersion === 'string'
    && dependencies.levelContentVersions[map.rulesVersion]
  ) {
    return dependencies.levelContentVersions[map.rulesVersion]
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
  encounterTemplateId,
  input,
  nodeId,
  path,
  repairs,
  rewardsEnabled,
}: {
  readonly content: LevelContentConfig
  readonly encounterTemplateId: string
  readonly input: JsonRecord | null
  readonly nodeId: string
  readonly path: string
  readonly repairs: SaveRepair[]
  readonly rewardsEnabled: boolean
}): GeneratedEncounterRecord {
  const template = content.encounterTemplates.find(
    ({ id }) => id === encounterTemplateId,
  )

  if (!template) {
    throw new Error(
      `No encounter ${encounterTemplateId} for node ${nodeId}`,
    )
  }

  resolveAllowedString({
    fallback: template.id,
    path: `${path}.encounterTemplateId`,
    repairs,
    value: input?.encounterTemplateId,
    isAllowed: (candidate) => candidate === template.id,
  })
  const inputWaves = Array.isArray(input?.waves)
    ? input.waves.filter(isRecord)
    : []
  const legacyMonsterIds = Array.isArray(input?.monsterIds)
    ? input.monsterIds
    : []
  let legacyMonsterIndex = 0
  const waves = template.waves.map((wave, waveIndex) => {
    const inputWave = inputWaves.find(
      ({ waveId }) => waveId === wave.id,
    )
    const inputSlots = Array.isArray(inputWave?.slots)
      ? inputWave.slots.filter(isRecord)
      : []
    const slots = wave.slots.flatMap((slot, slotIndex) => {
      const inputSlot = inputSlots.find(
        ({ slotId }) => slotId === slot.id,
      )
      const legacyMonsterId = legacyMonsterIds[legacyMonsterIndex]
      legacyMonsterIndex += 1

      if (!slot.required && !inputSlot && legacyMonsterId === undefined) {
        return []
      }

      const monsterId = resolveAllowedString({
        fallback: slot.monsterIds[0] as string,
        path: `${path}.waves[${waveIndex}].slots[${slotIndex}].monsterId`,
        repairs,
        value: inputSlot?.monsterId ?? legacyMonsterId,
        isAllowed: (candidate) =>
          slot.monsterIds.some((id) => id === candidate),
      })

      return [{ slotId: slot.id, monsterId }]
    })

    return { waveId: wave.id, slots }
  })

  return {
    nodeId,
    encounterTemplateId: template.id,
    waves,
    rewardOptionIds: rewardsEnabled
      ? repairRewardIds({
          content,
          path: `${path}.rewardOptionIds`,
          repairs,
          value: input?.rewardOptionIds,
        })
      : [],
  }
}

interface StageDefinition {
  readonly blueprintId: string
  readonly routeTemplateIds: readonly string[]
  readonly nodeEncounters: readonly StageNodeEncounterConfig[]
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
    if (
      node.type !== 'combat'
      && node.type !== 'elite'
      && node.type !== 'boss'
    ) {
      return []
    }

    const binding = definition.nodeEncounters.find(
      ({ nodeId }) => nodeId === node.id,
    )
    if (!binding) {
      throw new Error(`No authored encounter for node ${node.id}`)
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
      encounterTemplateId: binding.encounterTemplateId,
      input: inputEncounter,
      nodeId: node.id,
      path: `${path}.encounters[${pathIndex}]`,
      repairs,
      rewardsEnabled: node.type !== 'boss',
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

  if (isLegacyLevelContent(content)) {
    return repairLegacyRoundMapRecord({
      content,
      monsters: dependencies.monsters,
      repairs,
      value,
    })
  }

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
          nodeEncounters: blueprint.nodeEncounters,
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
        nodeEncounters: content.finalMission.nodeEncounters,
      },
      input: map.finalStage,
      path: 'currentRound.roundMap.finalStage',
      repairs,
    }),
  }
}
