import type {
  EncounterConfig,
  EncounterEnemyConfig,
  EncounterEnemyStatMultipliers,
} from '../../configs/combat/encounterTypes.ts'
import type {
  MonsterConfig,
} from '../../configs/combat/monsters.ts'
import type {
  FinalMissionConfig,
  GeneratedCombatNode,
  GeneratedEncounterRecord,
  GeneratedLevelNode,
  GeneratedStage,
  GeneratedStageRecord,
  LevelContentConfig,
  LevelDifficultyConfig,
  LevelEncounterTemplate,
  LevelStageBlueprint,
  RoundLevelMap,
  RoundLevelMapRecord,
  RouteNodeTemplate,
} from './levelTypes.ts'

function getMonster(
  monsters: readonly MonsterConfig[],
  monsterId: string,
): MonsterConfig {
  const monster = monsters.find(({ id }) => id === monsterId)

  if (!monster) {
    throw new Error(`Unknown monster ${monsterId}`)
  }

  return monster
}

function getThreatDepth(node: RouteNodeTemplate): number {
  if ('threatDepth' in node) {
    return node.threatDepth
  }

  throw new Error(
    `Combat node ${node.id} has no threat depth`,
  )
}

function getNodeSkillLevel(
  nodeType: GeneratedCombatNode['type'],
  difficulty: LevelDifficultyConfig,
): number {
  switch (nodeType) {
    case 'combat':
      return difficulty.ordinarySkillLevel
    case 'elite':
      return difficulty.eliteSkillLevel
    case 'boss':
      return difficulty.bossSkillLevel
  }
}

function createEncounterStatMultipliers({
  difficulty,
  nodeType,
  roleStatMultipliers,
  threatDepth,
}: {
  readonly difficulty: LevelDifficultyConfig
  readonly nodeType: GeneratedCombatNode['type']
  readonly roleStatMultipliers: EncounterEnemyStatMultipliers
  readonly threatDepth: number
}): EncounterEnemyStatMultipliers {
  const calculateMultiplier = (
    statName: keyof EncounterEnemyStatMultipliers,
  ) => {
    const eliteBonus =
      nodeType === 'elite'
        ? difficulty.eliteStatBonuses[statName]
        : 0

    return (
      difficulty.baseStatMultipliers[statName]
      + difficulty.depthStatMultipliers[statName]
        * threatDepth
      + eliteBonus
    ) * roleStatMultipliers[statName]
  }

  return {
    health: calculateMultiplier('health'),
    attack: calculateMultiplier('attack'),
    defense: calculateMultiplier('defense'),
  }
}

function createEncounterEnemy({
  difficulty,
  instanceId,
  monster,
  nodeType,
  positionRatio,
  roleStatMultipliers,
  threatDepth,
}: {
  readonly difficulty: LevelDifficultyConfig
  readonly instanceId: string
  readonly monster: MonsterConfig
  readonly nodeType: GeneratedCombatNode['type']
  readonly positionRatio: number
  readonly roleStatMultipliers: EncounterEnemyStatMultipliers
  readonly threatDepth: number
}): EncounterEnemyConfig {
  const statMultipliers = createEncounterStatMultipliers({
    difficulty,
    nodeType,
    roleStatMultipliers,
    threatDepth,
  })

  return {
    instanceId,
    monsterId: monster.id,
    positionRatio,
    statMultipliers,
    activeSkillLevel: getNodeSkillLevel(nodeType, difficulty),
    activeSkillBranch: monster.activeSkillBranch,
    passiveAbilities: monster.passiveAbilities.map(
      (passiveAbility) => ({
        ...passiveAbility,
      }),
    ),
  }
}

function createTemplateEncounter({
  difficulty,
  encounterRecord,
  encounterTemplate,
  monsters,
  nodeType,
  stageId,
  threatDepth,
}: {
  readonly difficulty: LevelDifficultyConfig
  readonly encounterRecord: GeneratedEncounterRecord
  readonly encounterTemplate: LevelEncounterTemplate
  readonly monsters: readonly MonsterConfig[]
  readonly nodeType: 'combat' | 'elite'
  readonly stageId: string
  readonly threatDepth: number
}): EncounterConfig {
  return {
    id: `${stageId}:${encounterRecord.nodeId}`,
    displayName: encounterTemplate.displayName,
    challengeTags: encounterTemplate.challengeTags,
    enemies: encounterTemplate.slots.map((slot, index) =>
      createEncounterEnemy({
        difficulty,
        instanceId:
          `${stageId}:${encounterRecord.nodeId}:enemy:${index + 1}`,
        monster: getMonster(
          monsters,
          encounterRecord.monsterIds[index] as string,
        ),
        nodeType,
        positionRatio: slot.positionRatio,
        roleStatMultipliers: {
          health: 1,
          attack: 1,
          defense: 1,
        },
        threatDepth,
      })
    ),
  }
}

function createBossEncounter({
  bossGuardMonsterIds,
  bossMonsterId,
  difficulty,
  monsters,
  nodeId,
  stageId,
  threatDepth,
}: {
  readonly bossGuardMonsterIds: readonly string[]
  readonly bossMonsterId: string
  readonly difficulty: LevelDifficultyConfig
  readonly monsters: readonly MonsterConfig[]
  readonly nodeId: string
  readonly stageId: string
  readonly threatDepth: number
}): EncounterConfig {
  const boss = getMonster(monsters, bossMonsterId)
  const monsterIds = [bossMonsterId, ...bossGuardMonsterIds]

  return {
    id: `${stageId}:${nodeId}`,
    displayName: boss.displayName,
    challengeTags: boss.challengeRoles,
    enemies: monsterIds.map((monsterId, index) =>
      createEncounterEnemy({
        difficulty,
        instanceId: `${stageId}:${nodeId}:enemy:${index + 1}`,
        monster: getMonster(monsters, monsterId),
        nodeType: 'boss',
        positionRatio:
          monsterIds.length === 1
            ? 0.5
            : 0.18 + index * (0.7 / (monsterIds.length - 1)),
        roleStatMultipliers:
          index === 0
            ? difficulty.bossStatMultipliers
            : difficulty.bossGuardStatMultipliers,
        threatDepth,
      })
    ),
  }
}

interface StageDefinition {
  readonly blueprintId: string
  readonly bossGuardMonsterIds: readonly string[]
  readonly bossMonsterId: string
  readonly challengeTags: GeneratedStage['challengeTags']
  readonly completionMoney: number
  readonly description: string
  readonly difficulty: GeneratedStage['difficulty']
  readonly displayName: string
  readonly encounterTemplateIds: readonly string[]
  readonly rewardLabel: string
}

function createSideStageDefinition(
  blueprint: LevelStageBlueprint,
): StageDefinition {
  return {
    ...blueprint,
    blueprintId: blueprint.id,
  }
}

function createFinalStageDefinition(
  mission: FinalMissionConfig,
): StageDefinition {
  return {
    blueprintId: mission.id,
    bossGuardMonsterIds: mission.bossGuardMonsterIds,
    bossMonsterId: mission.bossMonsterId,
    challengeTags: mission.challengeTags,
    completionMoney: mission.completionMoney,
    description: mission.stageDescription,
    difficulty: 'final',
    displayName: mission.stageDisplayName,
    encounterTemplateIds: mission.encounterTemplateIds,
    rewardLabel: '完成本輪任務',
  }
}

function resolveStage({
  content,
  definition,
  monsters,
  record,
}: {
  readonly content: LevelContentConfig
  readonly definition: StageDefinition
  readonly monsters: readonly MonsterConfig[]
  readonly record: GeneratedStageRecord
}): GeneratedStage {
  const route = content.routeTemplates.find(
    ({ id }) => id === record.routeTemplateId,
  )

  if (!route) {
    throw new Error(
      `Stage ${record.blueprintId} has unknown route `
      + record.routeTemplateId,
    )
  }

  const difficulty = content.difficultyModels[
    definition.difficulty
  ]
  const stageId = `stage:${definition.blueprintId}`
  const encounterRecords = new Map(
    record.encounters.map((encounter) => [
      encounter.nodeId,
      encounter,
    ]),
  )
  const nodes: GeneratedLevelNode[] = route.nodes.map((node) => {
    if (node.type === 'event' || node.type === 'treasure') {
      return {
        ...node,
      }
    }

    if (node.type === 'boss') {
      return {
        ...node,
        encounterTemplateId: null,
        encounter: createBossEncounter({
          bossGuardMonsterIds: definition.bossGuardMonsterIds,
          bossMonsterId: definition.bossMonsterId,
          difficulty,
          monsters,
          nodeId: node.id,
          stageId,
          threatDepth: getThreatDepth(node),
        }),
        rewardOptionIds: [],
      }
    }

    const encounterRecord = encounterRecords.get(node.id)

    if (!encounterRecord) {
      throw new Error(
        `Stage ${record.blueprintId} node ${node.id} `
        + 'has no saved encounter result',
      )
    }

    const encounterTemplate = content.encounterTemplates.find(
      ({ id }) => id === encounterRecord.encounterTemplateId,
    )

    if (!encounterTemplate) {
      throw new Error(
        `Stage ${record.blueprintId} node ${node.id} `
        + `has unknown encounter ${encounterRecord.encounterTemplateId}`,
      )
    }

    return {
      ...node,
      encounterTemplateId: encounterTemplate.id,
      encounter: createTemplateEncounter({
        difficulty,
        encounterRecord,
        encounterTemplate,
        monsters,
        nodeType: node.type,
        stageId,
        threatDepth: getThreatDepth(node),
      }),
      rewardOptionIds: [...encounterRecord.rewardOptionIds],
    }
  })
  const boss = getMonster(monsters, definition.bossMonsterId)

  return {
    id: stageId,
    blueprintId: definition.blueprintId,
    routeTemplateId: route.id,
    displayName: definition.displayName,
    description: definition.description,
    difficulty: definition.difficulty,
    warningLabel: difficulty.warningLabel,
    challengeTags: [...definition.challengeTags],
    bossDisplayName: boss.displayName,
    rewardLabel: definition.rewardLabel,
    completionMoney: definition.completionMoney,
    entryNodeId: route.entryNodeId,
    bossNodeId: route.bossNodeId,
    nodes,
  }
}

function resolveSideStage(
  record: GeneratedStageRecord,
  content: LevelContentConfig,
  monsters: readonly MonsterConfig[],
): GeneratedStage {
  const blueprint = content.stageBlueprints.find(
    ({ id }) => id === record.blueprintId,
  )

  if (!blueprint) {
    throw new Error(`Unknown stage blueprint ${record.blueprintId}`)
  }

  return resolveStage({
    content,
    definition: createSideStageDefinition(blueprint),
    monsters,
    record,
  })
}

export function resolveRoundLevelMap({
  content,
  monsters,
  record,
}: {
  readonly content: LevelContentConfig
  readonly monsters: readonly MonsterConfig[]
  readonly record: RoundLevelMapRecord
}): RoundLevelMap {
  if (record.finalStage.blueprintId !== content.finalMission.id) {
    throw new Error(
      `Unknown final mission ${record.finalStage.blueprintId}`,
    )
  }

  return {
    rulesVersion: record.rulesVersion,
    finalMissionId: record.finalStage.blueprintId,
    sideStages: record.sideStages.map((stage) =>
      resolveSideStage(stage, content, monsters)
    ),
    finalStage: resolveStage({
      content,
      definition: createFinalStageDefinition(
        content.finalMission,
      ),
      monsters,
      record: record.finalStage,
    }),
  }
}
