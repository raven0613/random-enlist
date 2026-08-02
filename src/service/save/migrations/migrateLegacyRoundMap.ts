import type {
  LevelContentConfig,
  LevelStageBlueprint,
  RoundLevelMapRecord,
  RouteTemplate,
  StageNodeEncounterConfig,
} from '../../levels/levelTypes.ts'
import {
  isLegacyLevelContent,
} from '../../levels/legacy/legacyLevelTypes.ts'
import {
  getLevelContentForSave,
} from '../compatibility/levelContentCompatibility.ts'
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

function addMigrationRepair(
  repairs: SaveRepair[],
  path: string,
  effect: string,
): void {
  repairs.push({
    path,
    source: 'migration',
    effect,
    valueSummary: 'schema 5 靜態識別碼格式',
  })
}

function getStringArray(value: unknown): readonly string[] {
  return Array.isArray(value)
    ? value.filter(
        (entry): entry is string => typeof entry === 'string',
      )
    : []
}

function getLegacyNode(
  stage: JsonRecord,
  nodeId: string,
): JsonRecord | null {
  if (!Array.isArray(stage.nodes)) {
    return null
  }

  const node = stage.nodes.find(
    (entry) => isRecord(entry) && entry.id === nodeId,
  )

  return isRecord(node) ? node : null
}

function selectRoute(
  stage: JsonRecord,
  routeIds: readonly string[],
  content: LevelContentConfig,
): RouteTemplate {
  const routes = content.routeTemplates.filter(
    ({ id }) => routeIds.includes(id),
  )
  const legacyNodeIds = new Set(
    Array.isArray(stage.nodes)
      ? stage.nodes.flatMap((node) =>
          isRecord(node) && typeof node.id === 'string'
            ? [node.id]
            : []
        )
      : [],
  )
  const exactRoute = routes.find(
    (route) =>
      route.nodes.length === legacyNodeIds.size
      && route.nodes.every(({ id }) => legacyNodeIds.has(id)),
  )
  const route = exactRoute ?? routes[0]

  if (!route) {
    throw new Error('No compatible route definition is available')
  }

  return route
}

function getLegacyMonsterIds(node: JsonRecord | null):
readonly string[] {
  if (
    !node
    || !isRecord(node.encounter)
  ) {
    return []
  }

  if (Array.isArray(node.encounter.waves)) {
    return node.encounter.waves.flatMap((wave) =>
      isRecord(wave) && Array.isArray(wave.enemies)
        ? wave.enemies.flatMap((enemy) =>
            isRecord(enemy) && typeof enemy.monsterId === 'string'
              ? [enemy.monsterId]
              : []
          )
        : []
    )
  }

  if (!Array.isArray(node.encounter.enemies)) {
    return []
  }

  return node.encounter.enemies.flatMap((enemy) =>
    isRecord(enemy) && typeof enemy.monsterId === 'string'
      ? [enemy.monsterId]
      : []
  )
}

function getEncounterTemplate({
  content,
  encounterTemplateId,
}: {
  readonly content: LevelContentConfig
  readonly encounterTemplateId: string
}) {
  const template = content.encounterTemplates.find(
    ({ id }) => id === encounterTemplateId,
  )

  if (!template) {
    throw new Error(
      `No encounter definition ${encounterTemplateId} is available`,
    )
  }

  return template
}

function migrateStage({
  blueprint,
  content,
  path,
  repairs,
  stage,
}: {
  readonly blueprint: {
    readonly id: string
    readonly routeTemplateIds: readonly string[]
    readonly nodeEncounters: readonly StageNodeEncounterConfig[]
  }
  readonly content: LevelContentConfig
  readonly path: string
  readonly repairs: SaveRepair[]
  readonly stage: JsonRecord
}): RoundLevelMapRecord['finalStage'] {
  const route = selectRoute(
    stage,
    blueprint.routeTemplateIds,
    content,
  )
  const encounters = route.nodes.flatMap((node) => {
    if (
      node.type !== 'combat'
      && node.type !== 'elite'
      && node.type !== 'boss'
    ) {
      return []
    }

    const legacyNode = getLegacyNode(stage, node.id)
    const legacyMonsterIds = getLegacyMonsterIds(legacyNode)
    const binding = blueprint.nodeEncounters.find(
      ({ nodeId }) => nodeId === node.id,
    )
    if (!binding) {
      throw new Error(`No authored encounter for node ${node.id}`)
    }
    const template = getEncounterTemplate({
      content,
      encounterTemplateId: binding.encounterTemplateId,
    })
    let monsterIndex = 0
    const waves = template.waves.map((wave) => ({
      waveId: wave.id,
      slots: wave.slots.flatMap((slot) => {
        const legacyMonsterId = legacyMonsterIds[monsterIndex]
        monsterIndex += 1

        if (!slot.required && legacyMonsterId === undefined) {
          return []
        }

        return [{
          slotId: slot.id,
          monsterId:
            legacyMonsterId
            && slot.monsterIds.some((id) => id === legacyMonsterId)
              ? legacyMonsterId
              : slot.monsterIds[0] as string,
        }]
      }),
    }))

    return [{
      nodeId: node.id,
      encounterTemplateId: template.id,
      waves,
      rewardOptionIds: node.type === 'boss'
        ? []
        : getStringArray(legacyNode?.rewardOptionIds),
    }]
  })

  addMigrationRepair(
    repairs,
    path,
    '將完整關卡快照縮減為藍圖、路線、遭遇、怪物與獎勵 ID',
  )

  return {
    blueprintId: blueprint.id,
    routeTemplateId: route.id,
    encounters,
  }
}

function getSideBlueprint(
  stage: JsonRecord,
  index: number,
  content: LevelContentConfig,
): LevelStageBlueprint {
  const blueprint = content.stageBlueprints.find(
    ({ id }) => id === stage.blueprintId,
  ) ?? content.stageBlueprints[index]
    ?? content.stageBlueprints[0]

  if (!blueprint) {
    throw new Error('No side-stage blueprint is available')
  }

  return blueprint
}

export function migrateLegacyRoundMap({
  dependencies,
  repairs,
  roundMap,
}: {
  readonly dependencies: SaveValidationDependencies
  readonly repairs: SaveRepair[]
  readonly roundMap: unknown
}): unknown {
  if (!isRecord(roundMap)) {
    return roundMap
  }

  const isCompact =
    Array.isArray(roundMap.sideStages)
    && roundMap.sideStages.every(
      (stage) =>
        isRecord(stage)
        && Array.isArray(stage.encounters)
        && !Object.prototype.hasOwnProperty.call(stage, 'nodes'),
    )
    && isRecord(roundMap.finalStage)
    && Array.isArray(roundMap.finalStage.encounters)
    && !Object.prototype.hasOwnProperty.call(
      roundMap.finalStage,
      'nodes',
    )

  if (isCompact) {
    return roundMap
  }

  const content = getLevelContentForSave(
    roundMap.rulesVersion,
    dependencies,
  )

  if (isLegacyLevelContent(content)) {
    return roundMap
  }

  const legacySideStages = Array.isArray(roundMap.sideStages)
    ? roundMap.sideStages.filter(isRecord)
    : []
  const finalStage = isRecord(roundMap.finalStage)
    ? roundMap.finalStage
    : {}

  return {
    rulesVersion: content.rules.rulesVersion,
    sideStages: legacySideStages.map((stage, index) => {
      const blueprint = getSideBlueprint(
        stage,
        index,
        content,
      )

      return migrateStage({
        blueprint,
        content,
        path: `currentRound.roundMap.sideStages[${index}]`,
        repairs,
        stage,
      })
    }),
    finalStage: migrateStage({
      blueprint: {
        id: content.finalMission.id,
        routeTemplateIds: [
          content.finalMission.routeTemplateId,
        ],
        nodeEncounters: content.finalMission.nodeEncounters,
      },
      content,
      path: 'currentRound.roundMap.finalStage',
      repairs,
      stage: finalStage,
    }),
  } satisfies RoundLevelMapRecord
}
