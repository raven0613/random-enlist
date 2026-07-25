import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import type {
  BattleEvent,
  BattleProjectile,
  CombatModifierEffect,
  CombatantState,
} from './combatTypes.ts'
import {
  resolveProjectilePayload,
} from './resolveCombatEffects.ts'

interface ProjectileAdvanceResult {
  readonly combatants: readonly CombatantState[]
  readonly modifiers: readonly CombatModifierEffect[]
  readonly projectiles: readonly BattleProjectile[]
  readonly events: readonly BattleEvent[]
  readonly nextEffectSequence: number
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

export function advanceProjectiles(
  combatants: readonly CombatantState[],
  modifiers: readonly CombatModifierEffect[],
  projectiles: readonly BattleProjectile[],
  elapsedSeconds: number,
  nextEffectSequence: number,
  battleConfig: BattleConfig,
): ProjectileAdvanceResult {
  let nextCombatants = combatants
  let nextModifiers = modifiers
  let sequence = nextEffectSequence
  const nextProjectiles: BattleProjectile[] = []
  const events: BattleEvent[] = []

  for (const projectile of projectiles) {
    const maximumTravelThisStep = projectile.speed * elapsedSeconds
    const remainingDistance =
      projectile.maximumDistance - projectile.travelledDistance
    const travelDistance = Math.max(
      0,
      Math.min(maximumTravelThisStep, remainingDistance),
    )
    const target = selectCollisionTarget(
      projectile,
      nextCombatants,
      travelDistance,
    )

    if (target) {
      const resolution = resolveProjectilePayload(
        nextCombatants,
        nextModifiers,
        projectile,
        target.instanceId,
        sequence,
        battleConfig,
      )

      nextCombatants = resolution.combatants
      nextModifiers = resolution.modifiers
      sequence = resolution.nextEffectSequence
      events.push({
        type: 'projectile_hit',
        projectileId: projectile.id,
        targetId: target.instanceId,
      })
      events.push(...resolution.events)
      continue
    }

    const travelledDistance =
      projectile.travelledDistance + travelDistance
    const elapsedLifetime =
      projectile.elapsedSeconds + elapsedSeconds

    if (
      travelledDistance
        >= projectile.maximumDistance - Number.EPSILON
      || elapsedLifetime
        >= projectile.maximumLifetimeSeconds - Number.EPSILON
    ) {
      continue
    }

    nextProjectiles.push({
      ...projectile,
      positionX:
        projectile.positionX
        + projectile.direction * travelDistance,
      travelledDistance,
      elapsedSeconds: elapsedLifetime,
    })
  }

  return {
    combatants: nextCombatants,
    modifiers: nextModifiers,
    projectiles: nextProjectiles,
    events,
    nextEffectSequence: sequence,
  }
}
