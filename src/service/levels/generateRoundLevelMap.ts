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
  StageNodeEncounterConfig,
} from './levelTypes.ts'
import {
  selectWithoutReplacement,
  selectOne,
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

function createEncounterRecord({
  content,
  encounterTemplate,
  includeReward,
  nodeId,
  randomSource,
}: {
  readonly content: LevelContentConfig
  readonly encounterTemplate: LevelEncounterTemplate
  readonly includeReward: boolean
  readonly nodeId: string
  readonly randomSource: RandomSource
}): GeneratedEncounterRecord {
  return {
    nodeId,
    encounterTemplateId: encounterTemplate.id,
    waves: encounterTemplate.waves.map((wave) => ({
      waveId: wave.id,
      slots: wave.slots.flatMap((slot) => {
        if (
          !slot.required
          && randomSource() >= slot.inclusionChance
        ) {
          return []
        }

        return [{
          slotId: slot.id,
          monsterId: selectOne(
            slot.monsterIds,
            randomSource,
            `Encounter ${encounterTemplate.id} wave ${wave.id} slot ${slot.id}`,
          ),
        }]
      }),
    })),
    rewardOptionIds: includeReward
      ? createRewardOptionIds(content, randomSource)
      : [],
  }
}

function createStageRecord({
  blueprintId,
  content,
  nodeEncounters,
  randomSource,
  route,
}: {
  readonly blueprintId: string
  readonly content: LevelContentConfig
  readonly nodeEncounters: readonly StageNodeEncounterConfig[]
  readonly randomSource: RandomSource
  readonly route: RouteTemplate
}): GeneratedStageRecord {
  const encounters = route.nodes.flatMap((node) => {
    if (
      node.type !== 'combat'
      && node.type !== 'elite'
      && node.type !== 'boss'
    ) {
      return []
    }

    const binding = nodeEncounters.find(
      ({ nodeId }) => nodeId === node.id,
    )
    const encounterTemplate = binding
      ? content.encounterTemplates.find(
          ({ id }) => id === binding.encounterTemplateId,
        )
      : undefined

    if (!encounterTemplate) {
      throw new Error(
        `Stage ${blueprintId} node ${node.id} has no authored encounter`,
      )
    }

    return [createEncounterRecord({
      content,
      encounterTemplate,
      includeReward: node.type !== 'boss',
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
    nodeEncounters: blueprint.nodeEncounters,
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
    nodeEncounters: mission.nodeEncounters,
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
