import type {
  ActiveSkillConfig,
} from '../../../configs/combat/activeSkills.ts'
import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import {
  calculateFinalDamage,
} from './combatMath.ts'
import {
  getAttackModifierMultiplier,
} from './combatModifiers.ts'
import {
  getActiveSkillConfig,
} from './combatConfigLookup.ts'
import {
  applyControlEffect,
  removeSleepAfterDamage,
} from './controlEffects.ts'
import type {
  BattleEvent,
  CombatModifierEffect,
  CombatantState,
  ProjectilePayload,
} from './combatTypes.ts'
import {
  applyForcedDisplacements,
  separateTeamCombatants,
} from './separateTeamCombatants.ts'

interface EffectResolution {
  readonly combatants: readonly CombatantState[]
  readonly modifiers: readonly CombatModifierEffect[]
  readonly events: readonly BattleEvent[]
  readonly nextEffectSequence: number
}

function getRawSkillDamage(
  source: CombatantState,
  skill: ActiveSkillConfig,
  modifiers: readonly CombatModifierEffect[],
  passiveDamageMultiplier: number,
): number {
  if (
    skill.effect.type !== 'damage'
    && skill.effect.type !== 'damage_and_stun'
    && skill.effect.type !== 'damage_and_knockback'
    && skill.effect.type !== 'area_damage'
  ) {
    return 0
  }

  return source.stats.attack
    * skill.effect.damageMultiplier
    * getAttackModifierMultiplier(modifiers, source.instanceId)
    * passiveDamageMultiplier
}

export function createSkillProjectilePayload(
  source: CombatantState,
  skill: ActiveSkillConfig,
  modifiers: readonly CombatModifierEffect[],
  passiveDamageMultiplier: number,
): ProjectilePayload {
  const rawDamage = getRawSkillDamage(
    source,
    skill,
    modifiers,
    passiveDamageMultiplier,
  )

  switch (skill.effect.type) {
    case 'damage':
      return {
        type: 'damage',
        rawDamage,
      }
    case 'damage_and_knockback':
      return {
        type: 'damage_and_knockback',
        rawDamage,
        knockbackDistance: skill.effect.knockbackDistance,
      }
    case 'area_damage':
      return {
        type: 'area_damage',
        rawDamage,
        areaRadius: skill.effect.areaRadius,
      }
    case 'damage_and_stun':
    case 'heal_lowest_health_ally':
    case 'team_attack_buff':
      throw new Error(
        `Active skill ${skill.id} cannot create a projectile for effect ${skill.effect.type}`,
      )
  }
}

function applyDamage(
  combatants: readonly CombatantState[],
  sourceId: string,
  targetId: string,
  rawDamage: number,
  battleConfig: BattleConfig,
): {
  readonly combatants: readonly CombatantState[]
  readonly event: BattleEvent | null
} {
  const target = combatants.find(
    ({ instanceId }) => instanceId === targetId,
  )

  if (!target?.isAlive) {
    return {
      combatants,
      event: null,
    }
  }

  const damage = calculateFinalDamage(
    rawDamage,
    target,
    battleConfig,
  )

  if (damage <= 0) {
    return {
      combatants,
      event: {
        type: 'damage',
        sourceId,
        targetId,
        damage: 0,
      },
    }
  }

  return {
    combatants: combatants.map((combatant) => {
      if (combatant.instanceId !== targetId) {
        return combatant
      }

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

      return {
        ...combatant,
        currentHealth,
        controls,
        actionLockRemainingSeconds: wokeFromSleep
          ? Math.max(
              combatant.actionLockRemainingSeconds,
              battleConfig.controlRecoveryActionIntervalSeconds,
            )
          : combatant.actionLockRemainingSeconds,
        isAlive: currentHealth > 0,
      }
    }),
    event: {
      type: 'damage',
      sourceId,
      targetId,
      damage,
    },
  }
}

export function resolveProjectilePayload(
  combatants: readonly CombatantState[],
  modifiers: readonly CombatModifierEffect[],
  projectile: {
    readonly id: string
    readonly sourceId: string
    readonly sourceTeamId: CombatantState['teamId']
    readonly direction: -1 | 1
    readonly payload: ProjectilePayload
  },
  impactTargetId: string,
  nextEffectSequence: number,
  battleConfig: BattleConfig,
): EffectResolution {
  const impactTarget = combatants.find(
    ({ instanceId }) => instanceId === impactTargetId,
  )

  if (!impactTarget?.isAlive) {
    return {
      combatants,
      modifiers,
      events: [],
      nextEffectSequence,
    }
  }

  const areaRadius = projectile.payload.type === 'area_damage'
    ? projectile.payload.areaRadius
    : null
  const targetIds = areaRadius !== null
    ? combatants
        .filter(
          (candidate) =>
            candidate.teamId !== projectile.sourceTeamId
            && candidate.isAlive
            && Math.abs(
              candidate.positionX - impactTarget.positionX,
            ) <= areaRadius,
        )
        .map(({ instanceId }) => instanceId)
    : [impactTargetId]
  let nextCombatants = combatants
  const events: BattleEvent[] = []

  for (const targetId of targetIds) {
    const damageResult = applyDamage(
      nextCombatants,
      projectile.sourceId,
      targetId,
      projectile.payload.rawDamage,
      battleConfig,
    )

    nextCombatants = damageResult.combatants

    if (damageResult.event) {
      events.push(damageResult.event)
    }
  }

  if (projectile.payload.type === 'damage_and_knockback') {
    const distance =
      projectile.direction * projectile.payload.knockbackDistance

    nextCombatants = applyForcedDisplacements(
      nextCombatants,
      [{
        combatantId: impactTargetId,
        distance,
      }],
      battleConfig,
    )
    nextCombatants = separateTeamCombatants(
      nextCombatants,
      impactTarget.teamId,
      battleConfig,
    )
    events.push({
      type: 'forced_displacement',
      sourceId: projectile.sourceId,
      targetId: impactTargetId,
      distance,
    })
  }

  return {
    combatants: nextCombatants,
    modifiers,
    events,
    nextEffectSequence,
  }
}

export function resolveInstantSkillEffect(
  combatants: readonly CombatantState[],
  modifiers: readonly CombatModifierEffect[],
  source: CombatantState,
  targetId: string,
  skill: ActiveSkillConfig,
  nextEffectSequence: number,
  passiveDamageMultiplier: number,
  battleConfig: BattleConfig,
): EffectResolution {
  switch (skill.effect.type) {
    case 'damage': {
      const result = applyDamage(
        combatants,
        source.instanceId,
        targetId,
        getRawSkillDamage(
          source,
          skill,
          modifiers,
          passiveDamageMultiplier,
        ),
        battleConfig,
      )

      return {
        combatants: result.combatants,
        modifiers,
        events: result.event ? [result.event] : [],
        nextEffectSequence,
      }
    }
    case 'heal_lowest_health_ally': {
      const target = combatants.find(
        ({ instanceId }) => instanceId === targetId,
      )

      if (!target?.isAlive) {
        return {
          combatants,
          modifiers,
          events: [],
          nextEffectSequence,
        }
      }

      const amount = Math.min(
        target.stats.health - target.currentHealth,
        Math.max(
          0,
          Math.round(
            target.stats.health * skill.effect.maxHealthRatio,
          ),
        ),
      )

      return {
        combatants: combatants.map((combatant) =>
          combatant.instanceId === targetId
            ? {
                ...combatant,
                currentHealth: combatant.currentHealth + amount,
              }
            : combatant
        ),
        modifiers,
        events: amount > 0
          ? [{
              type: 'healing',
              sourceId: source.instanceId,
              targetId,
              amount,
            }]
          : [],
        nextEffectSequence,
      }
    }
    case 'damage_and_stun': {
      const damageResult = applyDamage(
        combatants,
        source.instanceId,
        targetId,
        getRawSkillDamage(
          source,
          skill,
          modifiers,
          passiveDamageMultiplier,
        ),
        battleConfig,
      )
      const target = damageResult.combatants.find(
        ({ instanceId }) => instanceId === targetId,
      )

      if (!target?.isAlive) {
        return {
          combatants: damageResult.combatants,
          modifiers,
          events: damageResult.event ? [damageResult.event] : [],
          nextEffectSequence,
        }
      }

      const controlId = `control:${nextEffectSequence}`
      const controlledTarget = applyControlEffect(
        target,
        {
          id: controlId,
          type: 'stun',
          sourceId: source.instanceId,
          remainingSeconds: skill.effect.stunSeconds,
        },
        getActiveSkillConfig(target),
      )

      return {
        combatants: damageResult.combatants.map((combatant) =>
          combatant.instanceId === targetId
            ? controlledTarget
            : combatant
        ),
        modifiers,
        events: [
          ...(damageResult.event ? [damageResult.event] : []),
          {
            type: 'control_applied',
            sourceId: source.instanceId,
            targetId,
            controlType: 'stun',
          },
        ],
        nextEffectSequence: nextEffectSequence + 1,
      }
    }
    case 'team_attack_buff': {
      const newModifiers: CombatModifierEffect[] = []
      const events: BattleEvent[] = []
      let sequence = nextEffectSequence

      for (const ally of combatants) {
        if (ally.teamId !== source.teamId || !ally.isAlive) {
          continue
        }

        const modifierId = `modifier:${sequence}`

        newModifiers.push({
          id: modifierId,
          sourceId: source.instanceId,
          targetId: ally.instanceId,
          type: 'attack_ratio',
          layer: skill.effect.modifierLayer,
          ratio: skill.effect.attackMultiplier - 1,
          remainingSeconds: skill.effect.durationSeconds,
        })
        events.push({
          type: 'modifier_applied',
          sourceId: source.instanceId,
          targetId: ally.instanceId,
          modifierId,
        })
        sequence += 1
      }

      return {
        combatants,
        modifiers: [...modifiers, ...newModifiers],
        events,
        nextEffectSequence: sequence,
      }
    }
    case 'damage_and_knockback':
    case 'area_damage':
      throw new Error(
        `Active skill ${skill.id} requires projectile resolution for ${skill.effect.type}`,
      )
  }
}
