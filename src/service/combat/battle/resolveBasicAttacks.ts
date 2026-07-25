import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import {
  getBasicAttackConfig,
} from './combatConfigLookup.ts'
import {
  calculateFinalDamage,
  isTargetInBasicAttackRange,
} from './combatMath.ts'
import {
  getAttackModifierMultiplier,
} from './combatModifiers.ts'
import {
  hasControlEffect,
  removeSleepAfterDamage,
} from './controlEffects.ts'
import type {
  BattleEvent,
  BattleProjectile,
  CombatModifierEffect,
  CombatantState,
} from './combatTypes.ts'

interface BasicAttackResolution {
  readonly combatants: readonly CombatantState[]
  readonly projectiles: readonly BattleProjectile[]
  readonly events: readonly BattleEvent[]
  readonly nextEffectSequence: number
}

export function resolveBasicAttacks(
  combatants: readonly CombatantState[],
  modifiers: readonly CombatModifierEffect[],
  projectiles: readonly BattleProjectile[],
  nextEffectSequence: number,
  battleConfig: BattleConfig,
): BasicAttackResolution {
  const combatantsById = new Map(
    combatants.map((combatant) => [
      combatant.instanceId,
      combatant,
    ]),
  )
  const damageByTargetId = new Map<string, number>()
  const attackingIds = new Set<string>()
  const nextProjectiles = [...projectiles]
  const events: BattleEvent[] = []
  let sequence = nextEffectSequence

  for (const attacker of combatants) {
    if (
      !attacker.isAlive
      || attacker.basicAttackProgress < 1
      || attacker.targetId === null
      || attacker.currentAction !== null
      || attacker.actionLockRemainingSeconds > 0
      || hasControlEffect(attacker.controls)
    ) {
      continue
    }

    const target = combatantsById.get(attacker.targetId)
    const attack = getBasicAttackConfig(attacker)

    if (
      !target?.isAlive
      || !isTargetInBasicAttackRange(
        attacker,
        target,
        attack,
        battleConfig,
      )
    ) {
      continue
    }

    const rawDamage =
      attacker.stats.attack
      * attack.damageMultiplier
      * getAttackModifierMultiplier(
        modifiers,
        attacker.instanceId,
      )

    attackingIds.add(attacker.instanceId)

    if (attack.delivery === 'ranged') {
      const projectileId = `projectile:${sequence}`
      const direction = target.positionX < attacker.positionX
        ? -1
        : 1

      nextProjectiles.push({
        id: projectileId,
        sourceId: attacker.instanceId,
        sourceTeamId: attacker.teamId,
        targetId: target.instanceId,
        positionX: attacker.positionX,
        direction,
        speed: attack.projectile.speed,
        collisionWidth: attack.projectile.collisionWidth,
        maximumDistance: attack.projectile.maximumDistance,
        maximumLifetimeSeconds:
          attack.projectile.maximumLifetimeSeconds,
        travelledDistance: 0,
        elapsedSeconds: 0,
        interception: attack.projectile.interception,
        payload: {
          type: 'damage',
          rawDamage,
        },
      })
      events.push(
        {
          type: 'basic_attack',
          attackerId: attacker.instanceId,
          targetId: target.instanceId,
          damage: 0,
        },
        {
          type: 'projectile_created',
          projectileId,
          sourceId: attacker.instanceId,
        },
      )
      sequence += 1
      continue
    }

    const damage = calculateFinalDamage(
      rawDamage,
      target,
      battleConfig,
    )

    damageByTargetId.set(
      target.instanceId,
      (damageByTargetId.get(target.instanceId) ?? 0) + damage,
    )
    events.push(
      {
        type: 'basic_attack',
        attackerId: attacker.instanceId,
        targetId: target.instanceId,
        damage,
      },
      {
        type: 'damage',
        sourceId: attacker.instanceId,
        targetId: target.instanceId,
        damage,
      },
    )
  }

  const nextCombatants = combatants.map((combatant) => {
    const damage = damageByTargetId.get(combatant.instanceId) ?? 0
    const currentHealth = Math.max(
      0,
      combatant.currentHealth - damage,
    )
    const controls = removeSleepAfterDamage(
      combatant.controls,
      damage,
    )
    const wokeFromSleep =
      controls.length !== combatant.controls.length

    if (damage === 0 && !attackingIds.has(combatant.instanceId)) {
      return combatant
    }

    return {
      ...combatant,
      currentHealth,
      controls,
      isAlive: currentHealth > 0,
      basicAttackProgress: attackingIds.has(combatant.instanceId)
        ? 0
        : combatant.basicAttackProgress,
      actionLockRemainingSeconds:
        attackingIds.has(combatant.instanceId)
        || wokeFromSleep
          ? Math.max(
              combatant.actionLockRemainingSeconds,
              attackingIds.has(combatant.instanceId)
                ? battleConfig.minimumActionIntervalSeconds
                : 0,
              wokeFromSleep
                ? battleConfig
                    .controlRecoveryActionIntervalSeconds
                : 0,
            )
          : combatant.actionLockRemainingSeconds,
    }
  })

  return {
    combatants: nextCombatants,
    projectiles: nextProjectiles,
    events,
    nextEffectSequence: sequence,
  }
}
