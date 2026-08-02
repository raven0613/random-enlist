import type {
  MonsterConfig,
} from '../../configs/combat/monsters.ts'
import type {
  LevelContentConfig,
  LevelContentValidationResult,
  LevelEncounterTemplate,
  StageNodeEncounterConfig,
} from './levelTypes.ts'
import {
  collectDuplicateIds,
  validateNodeEncounters,
  validateRoute,
} from './levelContentValidationHelpers.ts'

interface ValidateLevelContentOptions {
  readonly content: LevelContentConfig
  readonly monsters: readonly MonsterConfig[]
}

function validateBossBinding({
  encounterTemplates,
  nodeEncounters,
  ownerId,
  bossNodeId,
}: {
  readonly encounterTemplates: readonly LevelEncounterTemplate[]
  readonly nodeEncounters: readonly StageNodeEncounterConfig[]
  readonly ownerId: string
  readonly bossNodeId: string
}): readonly string[] {
  const encounterId = nodeEncounters.find(
    ({ nodeId }) => nodeId === bossNodeId,
  )?.encounterTemplateId
  const encounter = encounterTemplates.find(
    ({ id }) => id === encounterId,
  )
  const bossSlots = encounter?.waves.flatMap(({ slots }) =>
    slots.filter(({ rank }) => rank === 'boss')
  ) ?? []

  return bossSlots.length === 1
    ? []
    : [`Stage ${ownerId} boss node must have exactly one boss slot`]
}

export function validateLevelContent({
  content,
  monsters,
}: ValidateLevelContentOptions): LevelContentValidationResult {
  const errors: string[] = []
  const monsterIds = new Set(monsters.map(({ id }) => id))
  const routeIds = new Set(
    content.routeTemplates.map(({ id }) => id),
  )
  const encounterIds = new Set(
    content.encounterTemplates.map(({ id }) => id),
  )

  errors.push(
    ...collectDuplicateIds(
      'Monster config',
      monsters.map(({ id }) => id),
    ),
    ...collectDuplicateIds(
      'Route config',
      content.routeTemplates.map(({ id }) => id),
    ),
    ...collectDuplicateIds(
      'Encounter config',
      content.encounterTemplates.map(({ id }) => id),
    ),
    ...collectDuplicateIds(
      'Stage config',
      content.stageBlueprints.map(({ id }) => id),
    ),
    ...collectDuplicateIds(
      'Expedition ability config',
      content.expeditionAbilities.map(({ id }) => id),
    ),
  )

  const quotaTotal = content.rules.difficultyOrder.reduce(
    (total, difficulty) =>
      total + content.rules.sideStageQuota[difficulty],
    0,
  )

  if (quotaTotal !== content.rules.sideStageCount) {
    errors.push(
      `Side-stage quota ${quotaTotal} does not match configured count ${content.rules.sideStageCount}`,
    )
  }

  if (
    content.expeditionAbilities.length
    < content.rules.rewardChoiceCount
  ) {
    errors.push(
      'Expedition ability pool is smaller than reward choice count',
    )
  }

  if (
    content.rules.browserSelectionStorageKey.length === 0
    || !Number.isInteger(
      content.rules.browserSelectionMaximumAttempts,
    )
    || content.rules.browserSelectionMaximumAttempts < 1
  ) {
    errors.push('Browser stage-selection retry config is invalid')
  }

  if (
    !Number.isFinite(content.expeditionRewards.defeatSalvageRate)
    || content.expeditionRewards.defeatSalvageRate < 0
    || content.expeditionRewards.defeatSalvageRate > 1
  ) {
    errors.push('Expedition defeat salvage rate is invalid')
  }

  for (const [difficulty, nodeRewards] of Object.entries(
    content.expeditionRewards.nodeLootMoney,
  )) {
    for (const [nodeType, amount] of Object.entries(nodeRewards)) {
      if (!Number.isSafeInteger(amount) || amount < 0) {
        errors.push(
          `Expedition ${difficulty} ${nodeType} loot money is invalid`,
        )
      }
    }
  }

  for (const difficulty of Object.values(
    content.difficultyModels,
  )) {
    const multiplierCollections: {
      readonly label: string
      readonly multipliers: {
        readonly health: number
        readonly attack: number
        readonly defense: number
      }
      readonly minimumExclusive?: number
      readonly minimumInclusive?: number
    }[] = [
      ...Object.entries(difficulty.growthProfiles).flatMap(
        ([profileId, profile]) => [
          {
            label: `${profileId} base stat multiplier`,
            multipliers: profile.baseStatMultipliers,
            minimumExclusive: 0,
          },
          {
            label: `${profileId} depth stat multiplier`,
            multipliers: profile.depthStatMultipliers,
            minimumInclusive: 0,
          },
          {
            label: `${profileId} elite stat bonus`,
            multipliers: profile.eliteStatBonuses,
            minimumInclusive: 0,
          },
        ],
      ),
      {
        label: 'boss stat multiplier',
        multipliers: difficulty.bossStatMultipliers,
        minimumExclusive: 0,
      },
      {
        label: 'boss guard stat multiplier',
        multipliers: difficulty.bossGuardStatMultipliers,
        minimumExclusive: 0,
      },
    ]

    for (const {
      label,
      minimumExclusive,
      minimumInclusive,
      multipliers,
    } of multiplierCollections) {
      for (const value of Object.values(multipliers)) {
        if (
          !Number.isFinite(value)
          || (
            minimumExclusive !== undefined
            && value <= minimumExclusive
          )
          || (
            minimumInclusive !== undefined
            && value < minimumInclusive
          )
        ) {
          errors.push(
            `Difficulty ${difficulty.id} has invalid ${label}`,
          )
          break
        }
      }
    }

    for (const skillLevel of [
      difficulty.ordinarySkillLevel,
      difficulty.eliteSkillLevel,
      difficulty.bossSkillLevel,
    ]) {
      if (!Number.isInteger(skillLevel) || skillLevel < 1) {
        errors.push(
          `Difficulty ${difficulty.id} has invalid skill level ${skillLevel}`,
        )
      }
    }
  }

  for (const difficulty of content.rules.difficultyOrder) {
    const candidateCount = content.stageBlueprints.filter(
      (blueprint) => blueprint.difficulty === difficulty,
    ).length
    const requiredCount =
      content.rules.sideStageQuota[difficulty]

    if (candidateCount <= requiredCount) {
      errors.push(
        `Difficulty ${difficulty} needs more than ${requiredCount} stage candidates`,
      )
    }
  }

  for (const route of content.routeTemplates) {
    errors.push(...validateRoute(route))
  }

  for (const encounter of content.encounterTemplates) {
    if (encounter.challengeTags.length === 0) {
      errors.push(`Encounter ${encounter.id} has no challenge tag`)
    }

    if (encounter.waves.length === 0) {
      errors.push(`Encounter ${encounter.id} has no waves`)
    }

    const waveIds = encounter.waves.map(({ id }) => id)

    if (new Set(waveIds).size !== waveIds.length) {
      errors.push(`Encounter ${encounter.id} has duplicate wave ids`)
    }

    if (encounter.waves[0]?.arrivalTimeSeconds !== 0) {
      errors.push(
        `Encounter ${encounter.id} first wave must arrive at time zero`,
      )
    }

    let previousArrivalTime = 0

    for (const wave of encounter.waves) {
      if (
        !Number.isFinite(wave.arrivalTimeSeconds)
        || wave.arrivalTimeSeconds < previousArrivalTime
      ) {
        errors.push(
          `Encounter ${encounter.id} has invalid wave arrival time ${wave.arrivalTimeSeconds}`,
        )
      }

      if (wave.slots.length === 0) {
        errors.push(
          `Encounter ${encounter.id} wave ${wave.id} has no enemy slots`,
        )
      }

      errors.push(...collectDuplicateIds(
        `Encounter ${encounter.id} wave ${wave.id}`,
        wave.slots.map(({ id }) => id),
      ))

      for (const slot of wave.slots) {
        if (
          !Number.isFinite(slot.positionRatio)
          || slot.positionRatio < 0
          || slot.positionRatio > 1
        ) {
          errors.push(
            `Encounter ${encounter.id} wave ${wave.id} has invalid position ratio ${slot.positionRatio}`,
          )
        }

        if (slot.monsterIds.length === 0) {
          errors.push(
            `Encounter ${encounter.id} wave ${wave.id} has an empty slot`,
          )
        }


        if (
          !Number.isFinite(slot.inclusionChance)
          || slot.inclusionChance <= 0
          || slot.inclusionChance > 1
          || (slot.required && slot.inclusionChance !== 1)
        ) {
          errors.push(
            `Encounter ${encounter.id} wave ${wave.id} slot ${slot.id} has invalid inclusion chance`,
          )
        }

        for (const monsterId of slot.monsterIds) {
          if (!monsterIds.has(monsterId)) {
            errors.push(
              `Encounter ${encounter.id} wave ${wave.id} references unknown monster ${monsterId}`,
            )
          }

          const monster = monsters.find(({ id }) => id === monsterId)
          const rankMatchesBossProfile = slot.rank === 'boss'
            ? monster?.growthProfile === 'boss'
            : monster?.growthProfile !== 'boss'
          if (!rankMatchesBossProfile) {
            errors.push(
              `Encounter ${encounter.id} wave ${wave.id} slot ${slot.id} has a mismatched boss rank`,
            )
          }
        }

        if (
          slot.rank === 'boss'
          && (!slot.required || slot.monsterIds.length !== 1)
        ) {
          errors.push(
            `Encounter ${encounter.id} wave ${wave.id} boss slot must be fixed and required`,
          )
        }
      }

      previousArrivalTime = wave.arrivalTimeSeconds
    }
  }

  for (const monster of monsters) {
    if (monster.challengeRoles.length === 0) {
      errors.push(`Monster ${monster.id} has no challenge role`)
    }

    for (const challengeRole of monster.challengeRoles) {
      if (
        content.challengeSolutions[challengeRole].length < 2
      ) {
        errors.push(
          `Challenge role ${challengeRole} needs at least two solution approaches`,
        )
      }
    }
  }

  for (const blueprint of content.stageBlueprints) {
    if (blueprint.challengeTags.length === 0) {
      errors.push(`Stage ${blueprint.id} has no challenge tag`)
    }

    if (
      !Number.isFinite(blueprint.completionMoney)
      || blueprint.completionMoney < 0
    ) {
      errors.push(
        `Stage ${blueprint.id} has invalid completion money`,
      )
    }

    for (const routeId of blueprint.routeTemplateIds) {
      if (!routeIds.has(routeId)) {
        errors.push(
          `Stage ${blueprint.id} references unknown route ${routeId}`,
        )
      }
      const route = content.routeTemplates.find(
        ({ id }) => id === routeId,
      )
      if (route) {
        errors.push(...validateNodeEncounters({
          encounterIds,
          nodeEncounters: blueprint.nodeEncounters,
          ownerId: blueprint.id,
          route,
        }))
        errors.push(...validateBossBinding({
          bossNodeId: route.bossNodeId,
          encounterTemplates: content.encounterTemplates,
          nodeEncounters: blueprint.nodeEncounters,
          ownerId: blueprint.id,
        }))
      }
    }

  }

  if (!routeIds.has(content.finalMission.routeTemplateId)) {
    errors.push(
      `Final mission references unknown route ${content.finalMission.routeTemplateId}`,
    )
  }

  if (content.finalMission.challengeTags.length === 0) {
    errors.push('Final mission has no challenge tag')
  }

  const finalRoute = content.routeTemplates.find(
    ({ id }) => id === content.finalMission.routeTemplateId,
  )
  if (finalRoute) {
    errors.push(...validateNodeEncounters({
      encounterIds,
      nodeEncounters: content.finalMission.nodeEncounters,
      ownerId: content.finalMission.id,
      route: finalRoute,
    }))
    errors.push(...validateBossBinding({
      bossNodeId: finalRoute.bossNodeId,
      encounterTemplates: content.encounterTemplates,
      nodeEncounters: content.finalMission.nodeEncounters,
      ownerId: content.finalMission.id,
    }))
  }

  return errors.length === 0
    ? {
        ok: true,
      }
    : {
        ok: false,
        errors,
      }
}
