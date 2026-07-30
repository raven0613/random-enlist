import type {
  RandomSource,
} from '../character/characterTypes.ts'
import type {
  GenerateRoundLevelMapOptions,
  GeneratedEncounterRecord,
  GeneratedStageRecord,
  LevelContentConfig,
  LevelEncounterTemplate,
  LevelStageBlueprint,
  RoundLevelMap,
  RoundLevelMapRecord,
  RouteTemplate,
} from './levelTypes.ts'
import {
  selectOne,
  selectWithoutReplacement,
} from './randomLevelSelection.ts'
import {
  resolveRoundLevelMap,
} from './resolveRoundLevelMap.ts'
import {
  validateLevelContent,
} from './validateLevelContent.ts'

function createRewardOptionIds(
  content: LevelContentConfig,
  randomSource: RandomSource,
): readonly string[] {
  return selectWithoutReplacement(
    content.expeditionAbilities,
    content.rules.rewardChoiceCount,
    randomSource,
    'Expedition reward',
  ).map(({ id }) => id)
}

function selectEncounterTemplate({
  allowedEncounters,
  blueprintId,
  nodeId,
  nodeType,
  randomSource,
}: {
  readonly allowedEncounters:
    readonly LevelEncounterTemplate[]
  readonly blueprintId: string
  readonly nodeId: string
  readonly nodeType: 'combat' | 'elite'
  readonly randomSource: RandomSource
}): LevelEncounterTemplate {
  return selectOne(
    allowedEncounters.filter(
      ({ allowedNodeTypes }) =>
        allowedNodeTypes.includes(nodeType),
    ),
    randomSource,
    `Stage ${blueprintId} node ${nodeId}`,
  )
}

function createEncounterRecord({
  content,
  encounterTemplate,
  nodeId,
  randomSource,
}: {
  readonly content: LevelContentConfig
  readonly encounterTemplate: LevelEncounterTemplate
  readonly nodeId: string
  readonly randomSource: RandomSource
}): GeneratedEncounterRecord {
  return {
    nodeId,
    encounterTemplateId: encounterTemplate.id,
    monsterIds: encounterTemplate.slots.map((slot, index) =>
      selectOne(
        slot.monsterIds,
        randomSource,
        `Encounter ${encounterTemplate.id} slot ${index + 1}`,
      )
    ),
    rewardOptionIds: createRewardOptionIds(
      content,
      randomSource,
    ),
  }
}

function createStageRecord({
  blueprintId,
  content,
  encounterTemplateIds,
  randomSource,
  route,
}: {
  readonly blueprintId: string
  readonly content: LevelContentConfig
  readonly encounterTemplateIds: readonly string[]
  readonly randomSource: RandomSource
  readonly route: RouteTemplate
}): GeneratedStageRecord {
  const allowedEncounters = content.encounterTemplates.filter(
    ({ id }) => encounterTemplateIds.includes(id),
  )
  const encounters = route.nodes.flatMap((node) => {
    if (node.type !== 'combat' && node.type !== 'elite') {
      return []
    }

    const encounterTemplate = selectEncounterTemplate({
      allowedEncounters,
      blueprintId,
      nodeId: node.id,
      nodeType: node.type,
      randomSource,
    })

    return [createEncounterRecord({
      content,
      encounterTemplate,
      nodeId: node.id,
      randomSource,
    })]
  })

  return {
    blueprintId,
    routeTemplateId: route.id,
    encounters,
  }
}

function getRoute(
  content: LevelContentConfig,
  routeId: string,
  ownerId: string,
): RouteTemplate {
  const route = content.routeTemplates.find(
    ({ id }) => id === routeId,
  )

  if (!route) {
    throw new Error(`${ownerId} has unknown route ${routeId}`)
  }

  return route
}

function createSideStageRecord(
  blueprint: LevelStageBlueprint,
  content: LevelContentConfig,
  randomSource: RandomSource,
): GeneratedStageRecord {
  const routeId = selectOne(
    blueprint.routeTemplateIds,
    randomSource,
    `Stage ${blueprint.id} route`,
  )

  return createStageRecord({
    blueprintId: blueprint.id,
    content,
    encounterTemplateIds: blueprint.encounterTemplateIds,
    randomSource,
    route: getRoute(
      content,
      routeId,
      `Stage ${blueprint.id}`,
    ),
  })
}

function createFinalStageRecord(
  content: LevelContentConfig,
  randomSource: RandomSource,
): GeneratedStageRecord {
  const mission = content.finalMission

  return createStageRecord({
    blueprintId: mission.id,
    content,
    encounterTemplateIds: mission.encounterTemplateIds,
    randomSource,
    route: getRoute(
      content,
      mission.routeTemplateId,
      `Final mission ${mission.id}`,
    ),
  })
}

export function generateRoundLevelMapRecord({
  content,
  monsters,
  randomSource,
}: GenerateRoundLevelMapOptions): RoundLevelMapRecord {
  const validation = validateLevelContent({
    content,
    monsters,
  })

  if (!validation.ok) {
    throw new Error(
      `Invalid level content: ${validation.errors.join('; ')}`,
    )
  }

  const selectedBlueprints: LevelStageBlueprint[] = []

  for (const difficulty of content.rules.difficultyOrder) {
    selectedBlueprints.push(
      ...selectWithoutReplacement(
        content.stageBlueprints.filter(
          (blueprint) => blueprint.difficulty === difficulty,
        ),
        content.rules.sideStageQuota[difficulty],
        randomSource,
        `Difficulty ${difficulty}`,
      ),
    )
  }

  return {
    rulesVersion: content.rules.rulesVersion,
    sideStages: selectedBlueprints.map((blueprint) =>
      createSideStageRecord(
        blueprint,
        content,
        randomSource,
      )
    ),
    finalStage: createFinalStageRecord(
      content,
      randomSource,
    ),
  }
}

export function generateRoundLevelMap(
  options: GenerateRoundLevelMapOptions,
): RoundLevelMap {
  const record = generateRoundLevelMapRecord(options)

  return resolveRoundLevelMap({
    content: options.content,
    monsters: options.monsters,
    record,
  })
}
