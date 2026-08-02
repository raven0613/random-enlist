import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import type {
  BattleEvent,
  BattleAreaEffect,
  BattleProjectile,
  CombatantState,
} from './combatTypes.ts'
import {
  resolveProjectileImpact,
} from './resolveProjectileImpact.ts'

interface ProjectileAdvanceResult {
  readonly combatants: readonly CombatantState[]
  readonly projectiles: readonly BattleProjectile[]
  readonly events: readonly BattleEvent[]
  readonly nextEffectSequence: number
  readonly remainingSkillEffectExecutions: number
  readonly spawnedAreas: readonly BattleAreaEffect[]
}

function getCollisionDistance(
  projectile: BattleProjectile,
  target: CombatantState,
  travelDistance: number,
): number | null {
  const centerDistance =
    projectile.direction
    * (target.positionX - projectile.positionX)
  const collisionDistance = centerDistance
    - (target.unitWidth + projectile.collisionWidth) / 2

  if (
    centerDistance < 0
    || collisionDistance > travelDistance + Number.EPSILON
  ) {
    return null
  }

  return Math.max(0, collisionDistance)
}

function selectCollisionTarget(
  projectile: BattleProjectile,
  combatants: readonly CombatantState[],
  travelDistance: number,
): CombatantState | null {
  let selected: CombatantState | null = null
  let selectedDistance = Number.POSITIVE_INFINITY

  for (const candidate of combatants) {
    if (
      !candidate.isAlive
      || candidate.teamId === projectile.sourceTeamId
      || (
        projectile.interception === 'pierce_valid_units'
        && projectile.hitTargetIds.includes(candidate.instanceId)
      )
      || (
        projectile.interception === 'ignore_intervening_units'
        && candidate.instanceId !== projectile.targetId
      )
    ) {
      continue
    }

    const collisionDistance = getCollisionDistance(
      projectile,
      candidate,
      travelDistance,
    )

    if (
      collisionDistance !== null
      && (
        collisionDistance < selectedDistance
        || (
          collisionDistance === selectedDistance
          && candidate.instanceId.localeCompare(
            selected?.instanceId ?? '',
          ) < 0
        )
      )
    ) {
      selected = candidate
      selectedDistance = collisionDistance
    }
  }

  return selected
}

function hasReachedPiercingHitLimit(
  projectile: Extract<
    BattleProjectile,
    { readonly interception: 'pierce_valid_units' }
  >,
): boolean {
  return projectile.maximumHits !== null
    && projectile.hitTargetIds.length >= projectile.maximumHits
}

export function advanceProjectiles(
  combatants: readonly CombatantState[],
  projectiles: readonly BattleProjectile[],
  elapsedSeconds: number,
  nextEffectSequence: number,
  battleConfig: BattleConfig,
  battleId: string,
  simulationTimeSeconds: number,
  remainingSkillEffectExecutions:
    number = battleConfig.maximumSkillEffectExecutionsPerStep,
): ProjectileAdvanceResult {
  let nextCombatants = combatants
  let sequence = nextEffectSequence
  let remainingEffectExecutions =
    remainingSkillEffectExecutions
  const nextProjectiles: BattleProjectile[] = []
  const events: BattleEvent[] = []
  const spawnedAreas: BattleAreaEffect[] = []

  for (const projectile of projectiles) {
    const maximumTravelThisStep = projectile.speed * elapsedSeconds
    const remainingDistance =
      projectile.maximumDistance - projectile.travelledDistance
    const travelDistance = Math.max(
      0,
      Math.min(maximumTravelThisStep, remainingDistance),
    )
    let currentProjectile = projectile
    let remainingTravelDistance = travelDistance
    let shouldKeepProjectile = true

    while (shouldKeepProjectile) {
      const target = selectCollisionTarget(
        currentProjectile,
        nextCombatants,
        remainingTravelDistance,
      )

      if (!target) {
        break
      }

      const collisionDistance = getCollisionDistance(
        currentProjectile,
        target,
        remainingTravelDistance,
      ) ?? 0
      currentProjectile = {
        ...currentProjectile,
        positionX:
          currentProjectile.positionX
          + currentProjectile.direction * collisionDistance,
        travelledDistance:
          currentProjectile.travelledDistance
          + collisionDistance,
      }
      remainingTravelDistance = Math.max(
        0,
        remainingTravelDistance - collisionDistance,
      )
      const resolution = resolveProjectileImpact({
        battleConfig,
        battleId,
        combatants: nextCombatants,
        effectExecutionBudget: remainingEffectExecutions,
        impactTargetId: target.instanceId,
        nextEffectSequence: sequence,
        projectile: currentProjectile,
        simulationTimeSeconds,
      })

      nextCombatants = resolution.combatants
      sequence = resolution.nextEffectSequence
      remainingEffectExecutions -=
        resolution.effectExecutions
      events.push({
        type: 'projectile_hit',
        projectileId: currentProjectile.id,
        targetId: target.instanceId,
      })
      events.push(...resolution.events)
      nextProjectiles.push(...resolution.spawnedProjectiles)
      spawnedAreas.push(...resolution.spawnedAreas)

      if (currentProjectile.interception !== 'pierce_valid_units') {
        shouldKeepProjectile = false
        break
      }

      currentProjectile = {
        ...currentProjectile,
        hitTargetIds: [
          ...currentProjectile.hitTargetIds,
          target.instanceId,
        ],
      }

      if (hasReachedPiercingHitLimit(currentProjectile)) {
        shouldKeepProjectile = false
      }
    }

    if (!shouldKeepProjectile) {
      continue
    }

    const travelledDistance =
      currentProjectile.travelledDistance
      + remainingTravelDistance
    const elapsedLifetime =
      currentProjectile.elapsedSeconds + elapsedSeconds

    if (
      travelledDistance
        >= projectile.maximumDistance - Number.EPSILON
      || elapsedLifetime
        >= projectile.maximumLifetimeSeconds - Number.EPSILON
    ) {
      continue
    }

    nextProjectiles.push({
      ...currentProjectile,
      positionX:
        currentProjectile.positionX
        + currentProjectile.direction * remainingTravelDistance,
      travelledDistance,
      elapsedSeconds: elapsedLifetime,
    })
  }

  return {
    combatants: nextCombatants,
    projectiles: nextProjectiles,
    events,
    nextEffectSequence: sequence,
    remainingSkillEffectExecutions:
      remainingEffectExecutions,
    spawnedAreas,
  }
}
