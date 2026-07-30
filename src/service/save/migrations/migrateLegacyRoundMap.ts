import type {
  LevelContentConfig,
  LevelEncounterTemplate,
  LevelStageBlueprint,
  RoundLevelMapRecord,
  RouteTemplate,
} from '../../levels/levelTypes.ts'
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
    valueSummary: 'schema 4 靜態識別碼格式',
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
    || !Array.isArray(node.encounter.enemies)
  ) {
    return []
  }

  return node.encounter.enemies.flatMap((enemy) =>
    isRecord(enemy) && typeof enemy.monsterId === 'string'
      ? [enemy.monsterId]
      : []
  )
}

function isTemplateCompatible(
  template: LevelEncounterTemplate,
  monsterIds: readonly string[],
): boolean {
  return template.slots.length === monsterIds.length
    && template.slots.every(
      (slot, index) =>
        typeof monsterIds[index] === 'string'
        && slot.monsterIds.some(
          (id) => id === monsterIds[index],
        ),
    )
}

function selectEncounterTemplate({
  content,
  encounterTemplateIds,
  legacyNode,
  monsterIds,
  nodeType,
}: {
  readonly content: LevelContentConfig
  readonly encounterTemplateIds: readonly string[]
  readonly legacyNode: JsonRecord | null
  readonly monsterIds: readonly string[]
  readonly nodeType: 'combat' | 'elite'
}): LevelEncounterTemplate {
  const candidates = content.encounterTemplates.filter(
    (template) =>
      encounterTemplateIds.includes(template.id)
      && template.allowedNodeTypes.includes(nodeType),
  )
  const legacyDisplayName =
    legacyNode
    && isRecord(legacyNode.encounter)
    && typeof legacyNode.encounter.displayName === 'string'
      ? legacyNode.encounter.displayName
      : null
  const template = candidates.find(
    (candidate) =>
      candidate.displayName === legacyDisplayName
      && isTemplateCompatible(candidate, monsterIds),
  ) ?? candidates.find(
    (candidate) =>
      isTemplateCompatible(candidate, monsterIds),
  ) ?? candidates[0]

  if (!template) {
    throw new Error(
      `No compatible ${nodeType} encounter definition is available`,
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
    readonly encounterTemplateIds: readonly string[]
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
    if (node.type !== 'combat' && node.type !== 'elite') {
      return []
    }

    const legacyNode = getLegacyNode(stage, node.id)
    const legacyMonsterIds = getLegacyMonsterIds(legacyNode)
    const template = selectEncounterTemplate({
      content,
      encounterTemplateIds: blueprint.encounterTemplateIds,
      legacyNode,
      monsterIds: legacyMonsterIds,
      nodeType: node.type,
    })
    const monsterIds = template.slots.map(
      (slot, index) => {
        const legacyMonsterId = legacyMonsterIds[index]

        return legacyMonsterId
          && slot.monsterIds.some(
            (id) => id === legacyMonsterId,
          )
          ? legacyMonsterId
          : slot.monsterIds[0] as string
      },
    )

    return [{
      nodeId: node.id,
      encounterTemplateId: template.id,
      monsterIds,
      rewardOptionIds: getStringArray(
        legacyNode?.rewardOptionIds,
      ),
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
        encounterTemplateIds:
          content.finalMission.encounterTemplateIds,
      },
      content,
      path: 'currentRound.roundMap.finalStage',
      repairs,
      stage: finalStage,
    }),
  } satisfies RoundLevelMapRecord
}
