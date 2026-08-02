import type {
  EncounterConfig,
  EncounterEnemyConfig,
  EncounterEnemyStatMultipliers,
} from '../../../configs/combat/encounterTypes.ts'
import type {
  MonsterConfig,
} from '../../../configs/combat/monsters.ts'
import type {
  GeneratedCombatNode,
  GeneratedEncounterRecord,
  GeneratedLevelNode,
  GeneratedStage,
  GeneratedStageRecord,
  RoundLevelMap,
  RoundLevelMapRecord,
  RouteNodeTemplate,
} from '../levelTypes.ts'
import {
  createLegacyEncounterSlotId,
  LEGACY_ENCOUNTER_WAVE_ID,
} from './legacyEncounterRecord.ts'
import type {
  LegacyFinalMissionConfig,
  LegacyLevelContentConfig,
  LegacyLevelDifficultyConfig,
  LegacyLevelEncounterTemplate,
  LegacyLevelStageBlueprint,
} from './legacyLevelTypes.ts'

function getMonster(
  monsters: readonly MonsterConfig[],
  monsterId: string,
): MonsterConfig {
  const monster = monsters.find(({ id }) => id === monsterId)

  if (!monster) {
    throw new Error(`Unknown legacy monster ${monsterId}`)
  }

  return monster
}

function getThreatDepth(node: RouteNodeTemplate): number {
  if ('threatDepth' in node) {
    return node.threatDepth
  }

  throw new Error(`Legacy combat node ${node.id} has no threat depth`)
}

function getSkillLevel(
  nodeType: GeneratedCombatNode['type'],
  difficulty: LegacyLevelDifficultyConfig,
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

function createStatMultipliers({
  difficulty,
  nodeType,
  roleMultipliers,
  threatDepth,
}: {
  readonly difficulty: LegacyLevelDifficultyConfig
  readonly nodeType: GeneratedCombatNode['type']
  readonly roleMultipliers: EncounterEnemyStatMultipliers
  readonly threatDepth: number
}): EncounterEnemyStatMultipliers {
  const calculate = (
    stat: keyof EncounterEnemyStatMultipliers,
  ): number => (
    difficulty.baseStatMultipliers[stat]
    + difficulty.depthStatMultipliers[stat] * threatDepth
    + (nodeType === 'elite'
      ? difficulty.eliteStatBonuses[stat]
      : 0)
  ) * roleMultipliers[stat]

  return {
    health: calculate('health'),
    attack: calculate('attack'),
    defense: calculate('defense'),
  }
}

function createEnemy({
  difficulty,
  instanceId,
  monster,
  nodeType,
  positionRatio,
  roleMultipliers,
  threatDepth,
}: {
  readonly difficulty: LegacyLevelDifficultyConfig
  readonly instanceId: string
  readonly monster: MonsterConfig
  readonly nodeType: GeneratedCombatNode['type']
  readonly positionRatio: number
  readonly roleMultipliers: EncounterEnemyStatMultipliers
  readonly threatDepth: number
}): EncounterEnemyConfig {
  return {
    instanceId,
    monsterId: monster.id,
    positionRatio,
    statMultipliers: createStatMultipliers({
      difficulty,
      nodeType,
      roleMultipliers,
      threatDepth,
    }),
    activeSkillLevel: getSkillLevel(nodeType, difficulty),
    activeSkillBranch: monster.activeSkillBranch,
    passiveAbilities: monster.passiveAbilities.map(
      (passiveAbility) => ({ ...passiveAbility }),
    ),
  }
}

function getLegacyWave(
  encounterRecord: GeneratedEncounterRecord,
) {
  if (
    encounterRecord.waves.length !== 1
    || encounterRecord.waves[0]?.waveId
      !== LEGACY_ENCOUNTER_WAVE_ID
  ) {
    throw new Error(
      `Legacy encounter ${encounterRecord.nodeId} must have one legacy wave`,
    )
  }

  return encounterRecord.waves[0]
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
  readonly difficulty: LegacyLevelDifficultyConfig
  readonly encounterRecord: GeneratedEncounterRecord
  readonly encounterTemplate: LegacyLevelEncounterTemplate
  readonly monsters: readonly MonsterConfig[]
  readonly nodeType: 'combat' | 'elite'
  readonly stageId: string
  readonly threatDepth: number
}): EncounterConfig {
  const wave = getLegacyWave(encounterRecord)

  if (wave.slots.length !== encounterTemplate.slots.length) {
    throw new Error(
      `Legacy encounter ${encounterRecord.nodeId} has invalid slot count`,
    )
  }

  return {
    id: `${stageId}:${encounterRecord.nodeId}`,
    displayName: encounterTemplate.displayName,
    challengeTags: encounterTemplate.challengeTags,
    waves: [{
      id: LEGACY_ENCOUNTER_WAVE_ID,
      arrivalTimeSeconds: 0,
      enemies: encounterTemplate.slots.map((slot, index) => {
        const slotRecord = wave.slots[index]
        const expectedSlotId = createLegacyEncounterSlotId(index)

        if (
          !slotRecord
          || slotRecord.slotId !== expectedSlotId
          || !slot.monsterIds.some(
            (monsterId) => monsterId === slotRecord.monsterId,
          )
        ) {
          throw new Error(
            `Legacy encounter ${encounterRecord.nodeId} `
            + `has invalid slot ${expectedSlotId}`,
          )
        }

        return createEnemy({
          difficulty,
          instanceId:
            `${stageId}:${encounterRecord.nodeId}:`
            + `${LEGACY_ENCOUNTER_WAVE_ID}:${expectedSlotId}`,
          monster: getMonster(monsters, slotRecord.monsterId),
          nodeType,
          positionRatio: slot.positionRatio,
          roleMultipliers: {
            health: 1,
            attack: 1,
            defense: 1,
          },
          threatDepth,
        })
      }),
    }],
  }
}

function createBossEncounter({
  definition,
  difficulty,
  encounterRecord,
  monsters,
  nodeId,
  stageId,
  threatDepth,
}: {
  readonly definition: StageDefinition
  readonly difficulty: LegacyLevelDifficultyConfig
  readonly encounterRecord: GeneratedEncounterRecord
  readonly monsters: readonly MonsterConfig[]
  readonly nodeId: string
  readonly stageId: string
  readonly threatDepth: number
}): EncounterConfig {
  const boss = getMonster(monsters, definition.bossMonsterId)
  const expectedMonsterIds = [
    definition.bossMonsterId,
    ...definition.bossGuardMonsterIds,
  ]
  const wave = getLegacyWave(encounterRecord)

  if (
    wave.slots.length !== expectedMonsterIds.length
    || wave.slots.some(
      ({ monsterId, slotId }, index) =>
        monsterId !== expectedMonsterIds[index]
        || slotId !== createLegacyEncounterSlotId(index),
    )
  ) {
    throw new Error(`Legacy boss encounter ${nodeId} is invalid`)
  }

  return {
    id: `${stageId}:${nodeId}`,
    displayName: boss.displayName,
    challengeTags: boss.challengeRoles,
    waves: [{
      id: LEGACY_ENCOUNTER_WAVE_ID,
      arrivalTimeSeconds: 0,
      enemies: wave.slots.map(({ monsterId, slotId }, index) =>
        createEnemy({
          difficulty,
          instanceId: `${stageId}:${nodeId}:legacy:${slotId}`,
          monster: getMonster(monsters, monsterId),
          nodeType: 'boss',
          positionRatio: wave.slots.length === 1
            ? 0.5
            : 0.18 + index * (0.7 / (wave.slots.length - 1)),
          roleMultipliers: index === 0
            ? difficulty.bossStatMultipliers
            : difficulty.bossGuardStatMultipliers,
          threatDepth,
        })
      ),
    }],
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

function createSideDefinition(
  blueprint: LegacyLevelStageBlueprint,
): StageDefinition {
  return { ...blueprint, blueprintId: blueprint.id }
}

function createFinalDefinition(
  mission: LegacyFinalMissionConfig,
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
  readonly content: LegacyLevelContentConfig
  readonly definition: StageDefinition
  readonly monsters: readonly MonsterConfig[]
  readonly record: GeneratedStageRecord
}): GeneratedStage {
  const route = content.routeTemplates.find(
    ({ id }) => id === record.routeTemplateId,
  )

  if (!route) {
    throw new Error(
      `Legacy stage ${record.blueprintId} has unknown route `
      + record.routeTemplateId,
    )
  }

  const difficulty = content.difficultyModels[definition.difficulty]
  const stageId = `stage:${definition.blueprintId}`
  const encounterRecords = new Map(
    record.encounters.map((encounter) => [encounter.nodeId, encounter]),
  )
  const nodes: GeneratedLevelNode[] = route.nodes.map((node) => {
    if (node.type === 'event' || node.type === 'treasure') {
      return { ...node }
    }

    const encounterRecord = encounterRecords.get(node.id)

    if (!encounterRecord) {
      throw new Error(
        `Legacy stage ${record.blueprintId} node ${node.id} `
        + 'has no saved encounter',
      )
    }

    if (node.type === 'boss') {
      return {
        ...node,
        encounterTemplateId: encounterRecord.encounterTemplateId,
        encounter: createBossEncounter({
          definition,
          difficulty,
          encounterRecord,
          monsters,
          nodeId: node.id,
          stageId,
          threatDepth: getThreatDepth(node),
        }),
        rewardOptionIds: [],
      }
    }

    const template = content.encounterTemplates.find(
      ({ id }) => id === encounterRecord.encounterTemplateId,
    )

    if (!template || !definition.encounterTemplateIds.includes(template.id)) {
      throw new Error(
        `Legacy stage ${record.blueprintId} node ${node.id} `
        + `has unknown encounter ${encounterRecord.encounterTemplateId}`,
      )
    }

    return {
      ...node,
      encounterTemplateId: template.id,
      encounter: createTemplateEncounter({
        difficulty,
        encounterRecord,
        encounterTemplate: template,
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

export function resolveLegacyRoundLevelMap({
  content,
  monsters,
  record,
}: {
  readonly content: LegacyLevelContentConfig
  readonly monsters: readonly MonsterConfig[]
  readonly record: RoundLevelMapRecord
}): RoundLevelMap {
  if (record.finalStage.blueprintId !== content.finalMission.id) {
    throw new Error(
      `Unknown legacy final mission ${record.finalStage.blueprintId}`,
    )
  }

  return {
    rulesVersion: content.rules.rulesVersion,
    finalMissionId: record.finalStage.blueprintId,
    sideStages: record.sideStages.map((stage) => {
      const blueprint = content.stageBlueprints.find(
        ({ id }) => id === stage.blueprintId,
      )

      if (!blueprint) {
        throw new Error(`Unknown legacy stage ${stage.blueprintId}`)
      }

      return resolveStage({
        content,
        definition: createSideDefinition(blueprint),
        monsters,
        record: stage,
      })
    }),
    finalStage: resolveStage({
      content,
      definition: createFinalDefinition(content.finalMission),
      monsters,
      record: record.finalStage,
    }),
  }
}
