import type {
  ResolvedActiveSkillConfig,
} from '../../../configs/combat/activeSkills.ts'
import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import {
  TARGET_PRIORITIES,
} from '../../../configs/combat/targeting.ts'
import {
  getDistanceBetweenCombatantEdges,
} from './combatMath.ts'
import type {
  CombatantState,
} from './combatTypes.ts'
import {
  selectCombatTarget,
} from './selectCombatTarget.ts'
import {
  getNegativeStatusCategories,
} from '../statuses/statusCategories.ts'

function selectLowestHealthAlly(
  source: CombatantState,
  combatants: readonly CombatantState[],
  maximumTargetHealthRatio: number | undefined,
): CombatantState | null {
  let selected: CombatantState | null = null

  for (const candidate of combatants) {
    if (
      candidate.teamId !== source.teamId
      || !candidate.isAlive
      || candidate.currentHealth >= candidate.stats.health
      || (
        maximumTargetHealthRatio !== undefined
        && candidate.currentHealth / candidate.stats.health
          >= maximumTargetHealthRatio
      )
    ) {
      continue
    }

    const candidateRatio =
      candidate.currentHealth / candidate.stats.health
    const selectedRatio = selected === null
      ? Number.POSITIVE_INFINITY
      : selected.currentHealth / selected.stats.health

    if (
      candidateRatio < selectedRatio
      || (
        candidateRatio === selectedRatio
        && source.defenseProfile?.role === 'support'
        && candidate.positionX < (selected?.positionX ?? Infinity)
      )
      || (
        candidateRatio === selectedRatio
        && (
          source.defenseProfile?.role !== 'support'
          || candidate.positionX === selected?.positionX
        )
        && candidate.instanceId.localeCompare(
          selected?.instanceId ?? '',
        ) < 0
      )
    ) {
      selected = candidate
    }
  }

  return selected
}

function getMaximumCastDistance(
  skill: ResolvedActiveSkillConfig,
  battleConfig: BattleConfig,
): number {
  return (
    battleConfig.battlefieldMaximumX
    - battleConfig.battlefieldMinimumX
  ) * skill.targeting.castRangeRatio
}

function selectEnemyNearestLowestHealthAlly(
  source: CombatantState,
  combatants: readonly CombatantState[],
  skill: ResolvedActiveSkillConfig,
  battleConfig: BattleConfig,
): CombatantState | null {
  const otherAllies = combatants.filter(
    (candidate) =>
      candidate.isAlive
      && candidate.teamId === source.teamId
      && candidate.instanceId !== source.instanceId,
  )
  const protectedAlly = (
    otherAllies.length > 0 ? otherAllies : [source]
  ).sort(
    (first, second) =>
      first.currentHealth / first.stats.health
      - second.currentHealth / second.stats.health
      || first.instanceId.localeCompare(second.instanceId),
  )[0]

  if (!protectedAlly) {
    return null
  }

  const maximumDistance = getMaximumCastDistance(
    skill,
    battleConfig,
  )

  return combatants
    .filter(
      (candidate) =>
        candidate.isAlive
        && candidate.teamId !== source.teamId
        && getDistanceBetweenCombatantEdges(
          source,
          candidate,
        ) <= maximumDistance,
    )
    .sort(
      (first, second) =>
        getDistanceBetweenCombatantEdges(
          protectedAlly,
          first,
        )
        - getDistanceBetweenCombatantEdges(
          protectedAlly,
          second,
        )
        || first.instanceId.localeCompare(second.instanceId),
    )[0] ?? null
}

function selectMostEnemiesInPath(
  source: CombatantState,
  combatants: readonly CombatantState[],
  skill: ResolvedActiveSkillConfig,
  battleConfig: BattleConfig,
): CombatantState | null {
  const maximumDistance = getMaximumCastDistance(
    skill,
    battleConfig,
  )
  const enemies = combatants.filter(
    (candidate) =>
      candidate.isAlive
      && candidate.teamId !== source.teamId
      && getDistanceBetweenCombatantEdges(
        source,
        candidate,
      ) <= maximumDistance,
  )
  const countPathEnemies = (target: CombatantState) =>
    enemies.filter(
      (candidate) =>
        candidate.instanceId !== target.instanceId
        && candidate.positionX
          > Math.min(source.positionX, target.positionX)
        && candidate.positionX
          < Math.max(source.positionX, target.positionX),
    ).length
  const maximumPathCount = Math.max(
    0,
    ...enemies.map(countPathEnemies),
  )

  if (maximumPathCount === 0) {
    return [...enemies].sort(
      (first, second) =>
        getDistanceBetweenCombatantEdges(source, first)
        - getDistanceBetweenCombatantEdges(source, second)
        || first.instanceId.localeCompare(second.instanceId),
    )[0] ?? null
  }

  return [...enemies].sort((first, second) => {
    const firstCount = countPathEnemies(first)
    const secondCount = countPathEnemies(second)

    return secondCount - firstCount
      || getDistanceBetweenCombatantEdges(source, second)
        - getDistanceBetweenCombatantEdges(source, first)
      || first.instanceId.localeCompare(second.instanceId)
  })[0] ?? null
}

function selectMostEnemiesInArea(
  source: CombatantState,
  combatants: readonly CombatantState[],
  skill: ResolvedActiveSkillConfig,
  battleConfig: BattleConfig,
): CombatantState | null {
  const maximumDistance = getMaximumCastDistance(
    skill,
    battleConfig,
  )
  const radius = skill.targeting.areaTargetRadius ?? 0
  const enemies = combatants.filter(
    (candidate) =>
      candidate.isAlive
      && candidate.teamId !== source.teamId,
  )
  const candidates = enemies.filter(
    (candidate) =>
      getDistanceBetweenCombatantEdges(source, candidate)
      <= maximumDistance,
  )

  return [...candidates].sort((first, second) => {
    const countNearby = (center: CombatantState) =>
      enemies.filter(
        (candidate) =>
          Math.abs(
            candidate.positionX - center.positionX,
          ) <= radius,
      ).length

    return countNearby(second) - countNearby(first)
      || getDistanceBetweenCombatantEdges(source, first)
        - getDistanceBetweenCombatantEdges(source, second)
      || first.instanceId.localeCompare(second.instanceId)
  })[0] ?? null
}

function selectHighestPredictedStatusArea(
  source: CombatantState,
  combatants: readonly CombatantState[],
  skill: ResolvedActiveSkillConfig,
  battleConfig: BattleConfig,
): CombatantState | null {
  const maximumDistance = getMaximumCastDistance(
    skill,
    battleConfig,
  )
  const radius = skill.targeting.areaTargetRadius ?? 0
  const enemies = combatants.filter(
    (candidate) =>
      candidate.isAlive
      && candidate.teamId !== source.teamId,
  )
  const candidates = enemies.filter(
    (candidate) =>
      getDistanceBetweenCombatantEdges(source, candidate)
        <= maximumDistance,
  )
  const damage = skill.effects.find(
    ({ type }) => type === 'damage',
  )
  const categoryScaling = damage?.type === 'damage'
    ? damage.scalings?.find(
        ({ type }) => type === 'target_status_categories',
      )
    : undefined
  const getPrediction = (center: CombatantState) => {
    const hits = enemies.filter(
      (candidate) =>
        Math.abs(candidate.positionX - center.positionX)
          <= radius,
    )
    const totalMultiplier = hits.reduce(
      (total, candidate) =>
        total
        + (
          damage?.type === 'damage'
            ? damage.damageMultiplier
            : 0
        )
        + (
          categoryScaling?.type === 'target_status_categories'
            ? Math.min(
                getNegativeStatusCategories(
                  candidate.statuses,
                ).size,
                categoryScaling.maximumCategories,
              ) * categoryScaling.multiplierPerCategory
            : 0
        ),
      0,
    )

    return {
      hitCount: hits.length,
      totalMultiplier,
    }
  }

  return [...candidates].sort((first, second) => {
    const firstPrediction = getPrediction(first)
    const secondPrediction = getPrediction(second)

    return secondPrediction.totalMultiplier
      - firstPrediction.totalMultiplier
      || secondPrediction.hitCount - firstPrediction.hitCount
      || getDistanceBetweenCombatantEdges(source, first)
        - getDistanceBetweenCombatantEdges(source, second)
      || first.instanceId.localeCompare(second.instanceId)
  })[0] ?? null
}

export function selectActiveSkillTarget(
  source: CombatantState,
  combatants: readonly CombatantState[],
  skill: ResolvedActiveSkillConfig,
  battleConfig: BattleConfig,
): CombatantState | null {
  switch (skill.targeting.priority) {
    case TARGET_PRIORITIES.nearestEnemy:
      if (source.defenseProfile !== null && source.targetId !== null) {
        const priorityTarget = combatants.find(
          (candidate) =>
            candidate.instanceId === source.targetId
            && candidate.teamId !== source.teamId
            && candidate.isAlive,
        )

        if (priorityTarget) {
          return priorityTarget
        }
      }

      return selectCombatTarget(
        {
          ...source,
          targetId: source.persistentSkillTargetId,
        },
        combatants,
        skill.targeting.priority,
        skill.targeting.lockStrategy,
      )
    case TARGET_PRIORITIES.lowestHealthAlly:
      return selectLowestHealthAlly(
        source,
        combatants,
        skill.targeting.maximumTargetHealthRatio,
      )
    case TARGET_PRIORITIES.self:
      return source.isAlive ? source : null
    case TARGET_PRIORITIES.enemyNearestLowestHealthAlly:
      return selectEnemyNearestLowestHealthAlly(
        source,
        combatants,
        skill,
        battleConfig,
      )
    case TARGET_PRIORITIES.mostEnemiesInPath:
      return selectMostEnemiesInPath(
        source,
        combatants,
        skill,
        battleConfig,
      )
    case TARGET_PRIORITIES.mostEnemiesInArea:
      return selectMostEnemiesInArea(
        source,
        combatants,
        skill,
        battleConfig,
      )
    case TARGET_PRIORITIES.highestPredictedStatusArea:
      return selectHighestPredictedStatusArea(
        source,
        combatants,
        skill,
        battleConfig,
      )
  }
}

export function isTargetInActiveSkillRange(
  source: CombatantState,
  target: CombatantState,
  skill: ResolvedActiveSkillConfig,
  battleConfig: BattleConfig,
): boolean {
  if (source.instanceId === target.instanceId) {
    return true
  }

  const battlefieldWidth =
    battleConfig.battlefieldMaximumX
    - battleConfig.battlefieldMinimumX

  return getDistanceBetweenCombatantEdges(source, target)
    <= battlefieldWidth * skill.targeting.castRangeRatio
}
