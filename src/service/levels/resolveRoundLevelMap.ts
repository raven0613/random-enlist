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
  EncounterSlotConfig,
  LevelStageBlueprint,
  RoundLevelMap,
  RoundLevelMapRecord,
  RouteNodeTemplate,
} from './levelTypes.ts'
import {
  isLegacyLevelContent,
} from './legacy/legacyLevelTypes.ts'
import type {
  VersionedLevelContentConfig,
} from './legacy/legacyLevelTypes.ts'
import {
  resolveLegacyRoundLevelMap,
} from './legacy/resolveLegacyRoundLevelMap.ts'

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
  monster,
  rank,
  roleStatMultipliers,
  threatDepth,
}: {
  readonly difficulty: LevelDifficultyConfig
  readonly monster: MonsterConfig
  readonly rank: EncounterSlotConfig['rank']
  readonly roleStatMultipliers: EncounterEnemyStatMultipliers
  readonly threatDepth: number
}): EncounterEnemyStatMultipliers {
  const calculateMultiplier = (
    statName: keyof EncounterEnemyStatMultipliers,
  ) => {
    const profile = monster.growthProfile === 'boss'
      ? difficulty.growthProfiles.standard
      : difficulty.growthProfiles[monster.growthProfile]
    const eliteBonus = rank === 'elite'
      ? profile.eliteStatBonuses[statName]
      : 0

    return (
      profile.baseStatMultipliers[statName]
      + profile.depthStatMultipliers[statName]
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
  rank,
  roleStatMultipliers,
  threatDepth,
}: {
  readonly difficulty: LevelDifficultyConfig
  readonly instanceId: string
  readonly monster: MonsterConfig
  readonly nodeType: GeneratedCombatNode['type']
  readonly positionRatio: number
  readonly rank: EncounterSlotConfig['rank']
  readonly roleStatMultipliers: EncounterEnemyStatMultipliers
  readonly threatDepth: number
}): EncounterEnemyConfig {
  const statMultipliers = createEncounterStatMultipliers({
    difficulty,
    monster,
    rank,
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
  readonly nodeType: GeneratedCombatNode['type']
  readonly stageId: string
  readonly threatDepth: number
}): EncounterConfig {
  return {
    id: `${stageId}:${encounterRecord.nodeId}`,
    displayName: encounterTemplate.displayName,
    challengeTags: encounterTemplate.challengeTags,
    waves: encounterTemplate.waves.map((wave) => {
      const waveRecord = encounterRecord.waves.find(
        ({ waveId }) => waveId === wave.id,
      )

      if (!waveRecord) {
        throw new Error(
          `Stage ${stageId} node ${encounterRecord.nodeId} `
          + `has no saved wave ${wave.id}`,
        )
      }

      const savedSlotIds = waveRecord.slots.map(
        ({ slotId }) => slotId,
      )
      const missingRequiredSlot = wave.slots.find(
        ({ id, required }) =>
          required && !savedSlotIds.includes(id),
      )

      if (missingRequiredSlot) {
        throw new Error(
          `Stage ${stageId} node ${encounterRecord.nodeId} `
          + `wave ${wave.id} has no saved slot ${missingRequiredSlot.id}`,
        )
      }
      if (new Set(savedSlotIds).size !== savedSlotIds.length) {
        throw new Error(
          `Stage ${stageId} node ${encounterRecord.nodeId} `
          + `wave ${wave.id} has duplicate saved slot IDs`,
        )
      }

      return {
        id: wave.id,
        arrivalTimeSeconds: wave.arrivalTimeSeconds,
        enemies: waveRecord.slots.map((slotRecord) => {
          const slot = wave.slots.find(
            ({ id }) => id === slotRecord.slotId,
          )

          if (!slot) {
            throw new Error(
              `Stage ${stageId} node ${encounterRecord.nodeId} `
              + `wave ${wave.id} has unknown slot ${slotRecord.slotId}`,
            )
          }

          if (!slot.monsterIds.some(
            (monsterId) => monsterId === slotRecord.monsterId,
          )) {
            throw new Error(
              `Stage ${stageId} node ${encounterRecord.nodeId} `
              + `wave ${wave.id} slot ${slot.id} rejects monster `
              + slotRecord.monsterId,
            )
          }

          return createEncounterEnemy({
            difficulty,
            instanceId:
              `${stageId}:${encounterRecord.nodeId}:`
              + `${wave.id}:${slot.id}`,
            monster: getMonster(monsters, slotRecord.monsterId),
            nodeType,
            positionRatio: slot.positionRatio,
            rank: slot.rank,
            roleStatMultipliers: getRoleStatMultipliers(
              difficulty,
              slot.rank,
            ),
            threatDepth,
          })
        }),
      }
    }),
  }
}

function getRoleStatMultipliers(
  difficulty: LevelDifficultyConfig,
  rank: EncounterSlotConfig['rank'],
): EncounterEnemyStatMultipliers {
  if (rank === 'boss') {
    return difficulty.bossStatMultipliers
  }

  if (rank === 'boss_guard') {
    return difficulty.bossGuardStatMultipliers
  }

  return { health: 1, attack: 1, defense: 1 }
}

interface StageDefinition {
  readonly blueprintId: string
  readonly challengeTags: GeneratedStage['challengeTags']
  readonly completionMoney: number
  readonly description: string
  readonly difficulty: GeneratedStage['difficulty']
  readonly displayName: string
  readonly nodeEncounters: FinalMissionConfig['nodeEncounters']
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
    challengeTags: mission.challengeTags,
    completionMoney: mission.completionMoney,
    description: mission.stageDescription,
    difficulty: 'final',
    displayName: mission.stageDisplayName,
    nodeEncounters: mission.nodeEncounters,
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
  const bossBinding = definition.nodeEncounters.find(
    ({ nodeId }) => nodeId === route.bossNodeId,
  )
  const bossTemplate = content.encounterTemplates.find(
    ({ id }) => id === bossBinding?.encounterTemplateId,
  )
  const bossMonsterId = bossTemplate?.waves
    .flatMap(({ slots }) => slots)
    .find(({ rank }) => rank === 'boss')
    ?.monsterIds[0]

  if (!bossMonsterId) {
    throw new Error(
      `Stage ${definition.blueprintId} has no authored boss slot`,
    )
  }

  const boss = getMonster(monsters, bossMonsterId)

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
  readonly content: VersionedLevelContentConfig
  readonly monsters: readonly MonsterConfig[]
  readonly record: RoundLevelMapRecord
}): RoundLevelMap {
  if (isLegacyLevelContent(content)) {
    return resolveLegacyRoundLevelMap({
      content,
      monsters,
      record,
    })
  }

  const currentContent = content as LevelContentConfig

  if (
    record.finalStage.blueprintId
      !== currentContent.finalMission.id
  ) {
    throw new Error(
      `Unknown final mission ${record.finalStage.blueprintId}`,
    )
  }

  return {
    rulesVersion: record.rulesVersion,
    finalMissionId: record.finalStage.blueprintId,
    sideStages: record.sideStages.map((stage) =>
      resolveSideStage(stage, currentContent, monsters)
    ),
    finalStage: resolveStage({
      content: currentContent,
      definition: createFinalStageDefinition(
        currentContent.finalMission,
      ),
      monsters,
      record: record.finalStage,
    }),
  }
}
