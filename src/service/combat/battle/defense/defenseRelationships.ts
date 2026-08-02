import type {
  BattleConfig,
} from '../../../../configs/combat/battleConfig.ts'
import type {
  BattleEvent,
  CombatantState,
} from '../combatTypes.ts'

const INTERCEPTION_CROSSING_TOLERANCE = 1e-7

function isLivingPlayer(
  combatant: CombatantState | undefined,
): combatant is CombatantState {
  return combatant?.teamId === 'player' && combatant.isAlive
}

export function countNaturalInterceptions(
  combatants: readonly CombatantState[],
  interceptorId: string,
  excludedEnemyId?: string,
): number {
  return combatants.filter(
    (combatant) =>
      combatant.isAlive
      && combatant.instanceId !== excludedEnemyId
      && combatant.naturalInterceptorId === interceptorId,
  ).length
}

export function recordFirstAttacker(
  combatants: readonly CombatantState[],
  sourceId: string,
  targetId: string,
  battleConfig: BattleConfig,
): readonly CombatantState[] {
  const source = combatants.find(
    ({ instanceId }) => instanceId === sourceId,
  )
  const target = combatants.find(
    ({ instanceId }) => instanceId === targetId,
  )

  if (
    !target?.isAlive
    || target.defenseProfile === null
    || target.hasEvaluatedFirstAttacker
  ) {
    return combatants
  }

  const firstAttackerId =
    isLivingPlayer(source)
    && countNaturalInterceptions(
      combatants,
      source.instanceId,
    ) < battleConfig.defenseBaseNaturalInterceptCapacity
      ? source.instanceId
      : null

  return combatants.map((combatant) =>
    combatant.instanceId === target.instanceId
      ? {
          ...combatant,
          firstAttackerId,
          hasEvaluatedFirstAttacker: true,
        }
      : combatant
  )
}

export function reconcileDefenseRelationships(
  combatants: readonly CombatantState[],
  battleConfig: BattleConfig,
): readonly CombatantState[] {
  const combatantsById = new Map(
    combatants.map((combatant) => [combatant.instanceId, combatant]),
  )

  return combatants.map((combatant) => {
    if (combatant.defenseProfile === null) {
      return combatant
    }

    const naturalInterceptor = combatant.naturalInterceptorId
      ? combatantsById.get(combatant.naturalInterceptorId)
      : undefined
    const tauntSource = combatant.tauntSourceId
      ? combatantsById.get(combatant.tauntSourceId)
      : undefined
    const firstAttacker = combatant.firstAttackerId
      ? combatantsById.get(combatant.firstAttackerId)
      : undefined
    const naturalInterceptorId = isLivingPlayer(naturalInterceptor)
      ? naturalInterceptor.instanceId
      : null
    const tauntSourceId = isLivingPlayer(tauntSource)
      ? tauntSource.instanceId
      : null
    const firstAttackerId =
      isLivingPlayer(firstAttacker)
      && countNaturalInterceptions(
        combatants,
        firstAttacker.instanceId,
        combatant.instanceId,
      ) < battleConfig.defenseBaseNaturalInterceptCapacity
        ? firstAttacker.instanceId
        : null

    if (
      naturalInterceptorId === combatant.naturalInterceptorId
      && tauntSourceId === combatant.tauntSourceId
      && firstAttackerId === combatant.firstAttackerId
    ) {
      return combatant
    }

    return {
      ...combatant,
      naturalInterceptorId:
        tauntSourceId === null ? naturalInterceptorId : null,
      tauntSourceId,
      firstAttackerId,
    }
  })
}

export function getDefensePriorityTargetId(
  enemy: CombatantState,
): string | null {
  return enemy.tauntSourceId
    ?? enemy.naturalInterceptorId
    ?? enemy.firstAttackerId
}

export function resolveNaturalInterceptions(
  combatants: readonly CombatantState[],
  previousPositionById: ReadonlyMap<string, number>,
  battleConfig: BattleConfig,
): {
  readonly combatants: readonly CombatantState[]
  readonly events: readonly BattleEvent[]
} {
  const enemyById = new Map(
    combatants.map((combatant) => [combatant.instanceId, combatant]),
  )
  const occupancyByPlayerId = new Map<string, number>()
  const events: BattleEvent[] = []

  for (const enemy of combatants) {
    if (enemy.naturalInterceptorId) {
      occupancyByPlayerId.set(
        enemy.naturalInterceptorId,
        (occupancyByPlayerId.get(enemy.naturalInterceptorId) ?? 0) + 1,
      )
    }
  }

  const enemies = combatants
    .filter(
      (combatant) =>
        combatant.isAlive
        && combatant.defenseProfile !== null
        && combatant.tauntSourceId === null
        && combatant.naturalInterceptorId === null,
    )
    .sort(
      (first, second) =>
        first.positionX - second.positionX
        || first.instanceId.localeCompare(second.instanceId),
    )

  for (const originalEnemy of enemies) {
    let enemy = enemyById.get(originalEnemy.instanceId)

    if (!enemy?.isAlive || enemy.defenseProfile === null) {
      continue
    }

    const previousX = previousPositionById.get(enemy.instanceId)
      ?? enemy.positionX
    const movementDirection = Math.sign(enemy.positionX - previousX)
    const getContactX = (candidate: CombatantState) => {
      const combinedHalfWidth =
        (candidate.unitWidth + enemy!.unitWidth) / 2

      if (movementDirection > 0) {
        return candidate.positionX - combinedHalfWidth
      }

      return candidate.positionX + combinedHalfWidth
    }
    const candidates = combatants
      .filter(
        (candidate) => {
          if (
            !candidate.isAlive
            || candidate.teamId !== 'player'
          ) {
            return false
          }

          const contactX = getContactX(candidate)

          if (movementDirection > 0) {
            return previousX - Number.EPSILON <= contactX
              && enemy!.positionX + Number.EPSILON >= contactX
          }

          return previousX + Number.EPSILON >= contactX
            && enemy!.positionX - Number.EPSILON <= contactX
        },
      )
      .sort(
        (first, second) =>
          (movementDirection > 0
            ? first.positionX - second.positionX
            : second.positionX - first.positionX)
          || first.instanceId.localeCompare(second.instanceId),
      )

    for (const candidate of candidates) {
      const occupancy = occupancyByPlayerId.get(
        candidate.instanceId,
      ) ?? 0

      if (
        occupancy
        >= battleConfig.defenseBaseNaturalInterceptCapacity
      ) {
        continue
      }

      if (enemy.remainingBreakthroughs > 0) {
        const contactX = getContactX(candidate)
        const passDirection: -1 | 1 = movementDirection === 0
          ? candidate.positionX <= enemy.positionX ? -1 : 1
          : movementDirection > 0 ? 1 : -1
        const passedPosition: number = contactX
          + passDirection * INTERCEPTION_CROSSING_TOLERANCE

        enemy = {
          ...enemy,
          positionX: passDirection > 0
            ? Math.max(enemy.positionX, passedPosition)
            : Math.min(enemy.positionX, passedPosition),
          remainingBreakthroughs:
            enemy.remainingBreakthroughs - 1,
        }
        enemyById.set(enemy.instanceId, enemy)
        events.push({
          type: 'breakthrough_used',
          enemyId: enemy.instanceId,
          bypassedInterceptorId: candidate.instanceId,
        })
        continue
      }

      const contactX = getContactX(candidate)
      enemy = {
        ...enemy,
        positionX: movementDirection > 0
          ? Math.min(enemy.positionX, contactX)
          : Math.max(enemy.positionX, contactX),
        naturalInterceptorId: candidate.instanceId,
        targetId: candidate.instanceId,
        currentAction:
          enemy.currentAction?.type === 'outpost_attack'
            ? null
            : enemy.currentAction,
      }
      enemyById.set(enemy.instanceId, enemy)
      occupancyByPlayerId.set(candidate.instanceId, occupancy + 1)
      events.push({
        type: 'interception_started',
        enemyId: enemy.instanceId,
        interceptorId: candidate.instanceId,
      })
      break
    }
  }

  return {
    combatants: combatants.map(
      (combatant) => enemyById.get(combatant.instanceId) ?? combatant,
    ),
    events,
  }
}
