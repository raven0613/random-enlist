import type {
  EncounterConfig,
  EncounterEnemyConfig,
  EncounterEnemyStatMultipliers,
} from '../../configs/combat/encounterTypes.ts'
import type {
  MonsterConfig,
} from '../../configs/combat/monsters.ts'
import type {
  RandomSource,
} from '../character/characterTypes.ts'
import type {
  FinalMissionConfig,
  GenerateRoundLevelMapOptions,
  GeneratedCombatNode,
  GeneratedLevelNode,
  GeneratedStage,
  LevelContentConfig,
  LevelDifficultyConfig,
  LevelEncounterTemplate,
  LevelStageBlueprint,
  RouteTemplate,
} from './levelTypes.ts'
import {
  validateLevelContent,
} from './validateLevelContent.ts'
import {
  selectOne,
  selectWithoutReplacement,
} from './randomLevelSelection.ts'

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
  readonly roleStatMultipliers:
    EncounterEnemyStatMultipliers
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
  readonly roleStatMultipliers:
    EncounterEnemyStatMultipliers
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
    // Keep the scalar fallback so existing encounter snapshots
    // remain valid while new maps use per-stat balancing.
    statMultiplier: statMultipliers.health,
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
  encounterTemplate,
  monsters,
  nodeId,
  nodeType,
  randomSource,
  stageId,
  threatDepth,
}: {
  readonly difficulty: LevelDifficultyConfig
  readonly encounterTemplate: LevelEncounterTemplate
  readonly monsters: readonly MonsterConfig[]
  readonly nodeId: string
  readonly nodeType: 'combat' | 'elite'
  readonly randomSource: RandomSource
  readonly stageId: string
  readonly threatDepth: number
}): EncounterConfig {
  return {
    id: `${stageId}:${nodeId}`,
    displayName: encounterTemplate.displayName,
    challengeTags: encounterTemplate.challengeTags,
    enemies: encounterTemplate.slots.map((slot, index) => {
      const monsterId = selectOne(
        slot.monsterIds,
        randomSource,
        `Encounter ${encounterTemplate.id} slot ${index + 1}`,
      )

      return createEncounterEnemy({
        difficulty,
        instanceId: `${stageId}:${nodeId}:enemy:${index + 1}`,
        monster: getMonster(monsters, monsterId),
        nodeType,
        positionRatio: slot.positionRatio,
        roleStatMultipliers: {
          health: 1,
          attack: 1,
          defense: 1,
        },
        threatDepth,
      })
    }),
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
  const enemyIds = [bossMonsterId, ...bossGuardMonsterIds]

  return {
    id: `${stageId}:${nodeId}`,
    displayName: boss.displayName,
    challengeTags: boss.challengeRoles,
    enemies: enemyIds.map((monsterId, index) =>
      createEncounterEnemy({
        difficulty,
        instanceId: `${stageId}:${nodeId}:enemy:${index + 1}`,
        monster: getMonster(monsters, monsterId),
        nodeType: 'boss',
        positionRatio:
          enemyIds.length === 1
            ? 0.5
            : 0.18 + index * (0.7 / (enemyIds.length - 1)),
        roleStatMultipliers:
          index === 0
            ? difficulty.bossStatMultipliers
            : difficulty.bossGuardStatMultipliers,
        threatDepth,
      })
    ),
  }
}

function createRewardOptions(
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

function createStage({
  blueprintId,
  bossGuardMonsterIds,
  bossMonsterId,
  challengeTags,
  completionMoney,
  content,
  description,
  difficultyId,
  displayName,
  encounterTemplateIds,
  monsters,
  randomSource,
  rewardLabel,
  route,
}: {
  readonly blueprintId: string
  readonly bossGuardMonsterIds: readonly string[]
  readonly bossMonsterId: string
  readonly challengeTags: GeneratedStage['challengeTags']
  readonly completionMoney: number
  readonly content: LevelContentConfig
  readonly description: string
  readonly difficultyId: GeneratedStage['difficulty']
  readonly displayName: string
  readonly encounterTemplateIds: readonly string[]
  readonly monsters: readonly MonsterConfig[]
  readonly randomSource: RandomSource
  readonly rewardLabel: string
  readonly route: RouteTemplate
}): GeneratedStage {
  const difficulty = content.difficultyModels[difficultyId]
  const stageId = `stage:${blueprintId}`
  const allowedEncounters = content.encounterTemplates.filter(
    ({ id }) => encounterTemplateIds.includes(id),
  )
  const nodes: GeneratedLevelNode[] = route.nodes.map(
    (node) => {
      if (node.type === 'event' || node.type === 'treasure') {
        return {
          ...node,
        }
      }

      if (node.type === 'boss') {
        return {
          ...node,
          encounter: createBossEncounter({
            bossGuardMonsterIds,
            bossMonsterId,
            difficulty,
            monsters,
            nodeId: node.id,
            stageId,
            threatDepth: node.threatDepth,
          }),
          rewardOptionIds: [],
        }
      }

      if (node.type !== 'combat' && node.type !== 'elite') {
        throw new Error(
          `Stage ${blueprintId} node ${node.id} has unsupported type ${node.type}`,
        )
      }

      const nodeType = node.type
      const legalEncounters = allowedEncounters.filter(
        ({ allowedNodeTypes }) =>
          allowedNodeTypes.includes(nodeType),
      )
      const encounterTemplate = selectOne(
        legalEncounters,
        randomSource,
        `Stage ${blueprintId} node ${node.id}`,
      )

      return {
        ...node,
        encounter: createTemplateEncounter({
          difficulty,
          encounterTemplate,
          monsters,
          nodeId: node.id,
          nodeType,
          randomSource,
          stageId,
          threatDepth: node.threatDepth,
        }),
        rewardOptionIds: createRewardOptions(
          content,
          randomSource,
        ),
      }
    },
  )
  const boss = getMonster(monsters, bossMonsterId)

  return {
    id: stageId,
    blueprintId,
    displayName,
    description,
    difficulty: difficultyId,
    warningLabel: difficulty.warningLabel,
    challengeTags,
    bossDisplayName: boss.displayName,
    rewardLabel,
    completionMoney,
    entryNodeId: route.entryNodeId,
    bossNodeId: route.bossNodeId,
    nodes,
  }
}

function createSideStage(
  blueprint: LevelStageBlueprint,
  content: LevelContentConfig,
  monsters: readonly MonsterConfig[],
  randomSource: RandomSource,
): GeneratedStage {
  const routeId = selectOne(
    blueprint.routeTemplateIds,
    randomSource,
    `Stage ${blueprint.id} route`,
  )
  const route = content.routeTemplates.find(
    ({ id }) => id === routeId,
  )

  if (!route) {
    throw new Error(`Stage ${blueprint.id} has unknown route ${routeId}`)
  }

  return createStage({
    ...blueprint,
    blueprintId: blueprint.id,
    content,
    difficultyId: blueprint.difficulty,
    monsters,
    randomSource,
    route,
  })
}

function createFinalStage(
  mission: FinalMissionConfig,
  content: LevelContentConfig,
  monsters: readonly MonsterConfig[],
  randomSource: RandomSource,
): GeneratedStage {
  const route = content.routeTemplates.find(
    ({ id }) => id === mission.routeTemplateId,
  )

  if (!route) {
    throw new Error(
      `Final mission ${mission.id} has unknown route ${mission.routeTemplateId}`,
    )
  }

  return createStage({
    blueprintId: mission.id,
    bossGuardMonsterIds: mission.bossGuardMonsterIds,
    bossMonsterId: mission.bossMonsterId,
    challengeTags: mission.challengeTags,
    completionMoney: mission.completionMoney,
    content,
    description: mission.stageDescription,
    difficultyId: 'final',
    displayName: mission.stageDisplayName,
    encounterTemplateIds: mission.encounterTemplateIds,
    monsters,
    randomSource,
    rewardLabel: '完成本輪任務',
    route,
  })
}

export function generateRoundLevelMap({
  content,
  monsters,
  randomSource,
}: GenerateRoundLevelMapOptions): import('./levelTypes.ts').RoundLevelMap {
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
    finalMissionId: content.finalMission.id,
    sideStages: selectedBlueprints.map((blueprint) =>
      createSideStage(
        blueprint,
        content,
        monsters,
        randomSource,
      )
    ),
    finalStage: createFinalStage(
      content.finalMission,
      content,
      monsters,
      randomSource,
    ),
  }
}
