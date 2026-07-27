import type {
  ActiveSkillEffectTarget,
} from '../../../configs/combat/activeSkills.ts'
import {
  getDistanceBetweenCombatantEdges,
} from '../battle/combatMath.ts'
import type {
  CombatantState,
} from '../battle/combatTypes.ts'
import {
  selectChainTargets,
} from './selectChainTargets.ts'

interface SelectSkillEffectTargetsInput {
  readonly combatants: readonly CombatantState[]
  readonly initialCombatants: readonly CombatantState[]
  readonly hitTargetIds: readonly string[]
  readonly allHitTargetIds: readonly string[]
  readonly impactTargetId: string | null
  readonly selectedTargetId: string
  readonly sourceId: string
  readonly target: ActiveSkillEffectTarget
}

function findCombatant(
  combatants: readonly CombatantState[],
  instanceId: string | null,
): CombatantState | null {
  if (instanceId === null) {
    return null
  }

  return combatants.find(
    (combatant) => combatant.instanceId === instanceId,
  ) ?? null
}

function getCenter(
  input: SelectSkillEffectTargetsInput,
): CombatantState | null {
  switch (
    input.target.type === 'nearby_enemies'
    || input.target.type === 'nearby_allies'
      ? input.target.center
      : null
  ) {
    case 'source':
      return findCombatant(input.combatants, input.sourceId)
    case 'selected_target':
      return findCombatant(
        input.combatants,
        input.selectedTargetId,
      )
    case 'impact':
      return findCombatant(
        input.combatants,
        input.impactTargetId,
      )
    case null:
      return null
  }
}

function sortTargets(
  targets: readonly CombatantState[],
): readonly CombatantState[] {
  return [...targets].sort(
    (first, second) =>
      first.instanceId.localeCompare(second.instanceId),
  )
}

function sortByHealthRatio(
  targets: readonly CombatantState[],
): readonly CombatantState[] {
  return [...targets].sort(
    (first, second) =>
      first.currentHealth / first.stats.health
      - second.currentHealth / second.stats.health
      || first.instanceId.localeCompare(second.instanceId),
  )
}

function getDistance(
  first: CombatantState,
  second: CombatantState,
  measurement: 'centers' | 'edges',
): number {
  return measurement === 'edges'
    ? getDistanceBetweenCombatantEdges(first, second)
    : Math.abs(first.positionX - second.positionX)
}

export function selectSkillEffectTargets(
  input: SelectSkillEffectTargetsInput,
): readonly CombatantState[] {
  const source = findCombatant(
    input.combatants,
    input.sourceId,
  )

  switch (input.target.type) {
    case 'source':
      return source ? [source] : []
    case 'selected_target': {
      const selectedTarget = findCombatant(
        input.combatants,
        input.selectedTargetId,
      )

      return selectedTarget ? [selectedTarget] : []
    }
    case 'hit_targets': {
      return input.hitTargetIds.flatMap((targetId) => {
        const target = findCombatant(input.combatants, targetId)

        return target ? [target] : []
      })
    }
    case 'last_hit_target': {
      const targetId = input.hitTargetIds.at(-1)
      const target = findCombatant(
        input.combatants,
        targetId ?? null,
      )

      return target ? [target] : []
    }
    case 'closest_hit_target_to_impact': {
      const impact = findCombatant(
        input.initialCombatants,
        input.impactTargetId,
      )

      if (!impact) {
        return []
      }

      const closest = input.hitTargetIds
        .flatMap((targetId) => {
          const initial = findCombatant(
            input.initialCombatants,
            targetId,
          )

          return initial ? [initial] : []
        })
        .sort(
          (first, second) =>
            Math.abs(first.positionX - impact.positionX)
            - Math.abs(second.positionX - impact.positionX)
            || first.instanceId.localeCompare(second.instanceId),
        )[0]
      const current = closest
        ? findCombatant(input.combatants, closest.instanceId)
        : null

      return current ? [current] : []
    }
    case 'all_allies':
      return source
        ? sortTargets(
            input.combatants.filter(
              (candidate) =>
                candidate.isAlive
                && candidate.teamId === source.teamId,
            ),
          )
        : []
    case 'lowest_health_ally': {
      if (!source) {
        return []
      }

      const targetDefinition = input.target
      const allies = sortByHealthRatio(
        input.initialCombatants.filter(
          (candidate) =>
            candidate.isAlive
            && candidate.teamId === source.teamId
            && (
              !targetDefinition.excludeSource
              || candidate.instanceId !== source.instanceId
            ),
        ),
      )
      const selected = allies[0]

      if (selected) {
        const currentSelected = findCombatant(
          input.combatants,
          selected.instanceId,
        )

        return currentSelected?.isAlive
          ? [currentSelected]
          : []
      }

      return targetDefinition.fallbackToSource ? [source] : []
    }
    case 'source_and_lowest_other_ally': {
      if (!source) {
        return []
      }

      const ally = sortByHealthRatio(
        input.initialCombatants.filter(
          (candidate) =>
            candidate.isAlive
            && candidate.teamId === source.teamId
            && candidate.instanceId !== source.instanceId,
        ),
      )[0]

      const currentAlly = ally
        ? findCombatant(input.combatants, ally.instanceId)
        : null

      return currentAlly?.isAlive
        ? [source, currentAlly]
        : [source]
    }
    case 'nearby_allies_by_health': {
      const targetDefinition = input.target
      const center = findCombatant(
        input.combatants,
        input.selectedTargetId,
      )

      if (!source || !center) {
        return []
      }

      return sortByHealthRatio(
        input.initialCombatants.filter(
          (candidate) =>
            candidate.isAlive
            && candidate.currentHealth < candidate.stats.health
            && candidate.teamId === source.teamId
            && (
              !targetDefinition.excludeSelectedTarget
              || candidate.instanceId
                !== input.selectedTargetId
            )
            && getDistance(
              center,
              candidate,
              targetDefinition.distanceMeasurement,
            ) <= targetDefinition.radius,
        ),
      ).slice(
        targetDefinition.skip,
        targetDefinition.skip + targetDefinition.count,
      ).flatMap((candidate) => {
        const current = findCombatant(
          input.combatants,
          candidate.instanceId,
        )

        return current?.isAlive ? [current] : []
      })
    }
    case 'enemies_between_source_and_selected_target': {
      const initialSource = findCombatant(
        input.initialCombatants,
        input.sourceId,
      )
      const selectedTarget = findCombatant(
        input.initialCombatants,
        input.selectedTargetId,
      )

      if (!source || !initialSource || !selectedTarget) {
        return []
      }

      const minimumPosition = Math.min(
        initialSource.positionX,
        selectedTarget.positionX,
      )
      const maximumPosition = Math.max(
        initialSource.positionX,
        selectedTarget.positionX,
      )

      return sortTargets(
        input.combatants.filter(
          (candidate) =>
            candidate.isAlive
            && candidate.teamId !== source.teamId
            && candidate.instanceId !== selectedTarget.instanceId
            && candidate.positionX > minimumPosition
            && candidate.positionX < maximumPosition,
        ),
      )
    }
    case 'chain_enemies': {
      if (!source) {
        return []
      }

      return selectChainTargets({
        combatants: input.combatants,
        excludedTargetIds: input.allHitTargetIds,
        maximumTargets: input.target.maximumTargets,
        searchRadius: input.target.searchRadius,
        sourceTeamId: source.teamId,
        startTargetId:
          input.allHitTargetIds.at(-1)
          ?? input.selectedTargetId,
      })
    }
    case 'nearest_enemy_to_hit_target': {
      const targetDefinition = input.target

      if (!source) {
        return []
      }

      const center = findCombatant(
        input.initialCombatants,
        input.hitTargetIds[0] ?? null,
      )

      if (!center) {
        return []
      }

      const nearest = input.combatants
        .filter(
          (candidate) =>
            candidate.isAlive
            && candidate.teamId !== source.teamId
            && candidate.instanceId !== center.instanceId
            && Math.abs(
              candidate.positionX - center.positionX,
            ) <= targetDefinition.maximumDistance,
        )
        .sort(
          (first, second) =>
            Math.abs(first.positionX - center.positionX)
            - Math.abs(second.positionX - center.positionX)
            || first.instanceId.localeCompare(second.instanceId),
        )[0]

      return nearest ? [nearest] : []
    }
    case 'nearby_enemies':
    case 'nearby_allies': {
      const targetDefinition = input.target
      const center = getCenter(input)

      if (!source || !center) {
        return []
      }

      const selectsAllies =
        targetDefinition.type === 'nearby_allies'

      return sortTargets(
        input.combatants.filter((candidate) => {
          if (
            !candidate.isAlive
            || (
              selectsAllies
                ? candidate.teamId !== source.teamId
                : candidate.teamId === source.teamId
            )
          ) {
            return false
          }

          const distance = getDistance(
            center,
            candidate,
            targetDefinition.distanceMeasurement,
          )

          return distance <= targetDefinition.radius
        }),
      )
    }
  }
}
