import type {
  TargetLockStrategy,
} from '../../../configs/combat/targeting.ts'
import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import {
  TARGET_LOCK_STRATEGIES,
} from '../../../configs/combat/targeting.ts'
import {
  getActiveSkillConfig,
} from './combatConfigLookup.ts'
import {
  getActiveSkillDamageMultiplier,
} from './combatPassives.ts'
import {
  hasControlEffect,
} from './controlEffects.ts'
import type {
  BattleEvent,
  BattleProjectile,
  CombatModifierEffect,
  CombatantState,
} from './combatTypes.ts'
import {
  createSkillProjectilePayload,
  resolveInstantSkillEffect,
} from './resolveCombatEffects.ts'
import {
  isTargetInActiveSkillRange,
  selectActiveSkillTarget,
} from './selectActiveSkillTarget.ts'

interface SkillResolutionResult {
  readonly combatants: readonly CombatantState[]
  readonly modifiers: readonly CombatModifierEffect[]
  readonly projectiles: readonly BattleProjectile[]
  readonly events: readonly BattleEvent[]
  readonly nextEffectSequence: number
}

export function resolveCompletedActiveSkills(
  combatants: readonly CombatantState[],
  modifiers: readonly CombatModifierEffect[],
  projectiles: readonly BattleProjectile[],
  nextEffectSequence: number,
  battleConfig: BattleConfig,
): SkillResolutionResult {
  let nextCombatants = combatants
  let nextModifiers = modifiers
  let sequence = nextEffectSequence
  const nextProjectiles = [...projectiles]
  const events: BattleEvent[] = []

  for (const originalCaster of combatants) {
    const caster = nextCombatants.find(
      ({ instanceId }) =>
        instanceId === originalCaster.instanceId,
    )
    const action = caster?.currentAction ?? null

    if (
      !caster
      || !caster.isAlive
      || action === null
      || action.remainingSeconds > Number.EPSILON
    ) {
      continue
    }

    const skill = getActiveSkillConfig(caster)
    const target = nextCombatants.find(
      ({ instanceId }) => instanceId === action.targetId,
    )

    nextCombatants = nextCombatants.map((combatant) =>
      combatant.instanceId === caster.instanceId
        ? {
            ...combatant,
            currentAction: null,
            actionLockRemainingSeconds: Math.max(
              combatant.actionLockRemainingSeconds,
              battleConfig.minimumActionIntervalSeconds,
            ),
          }
        : combatant
    )

    if (!target) {
      continue
    }

    if (skill.delivery.type === 'projectile') {
      const direction = target.positionX < caster.positionX
        ? -1
        : 1
      const projectileId = `projectile:${sequence}`

      nextProjectiles.push({
        id: projectileId,
        sourceId: caster.instanceId,
        sourceTeamId: caster.teamId,
        targetId: target.instanceId,
        positionX: caster.positionX,
        direction,
        speed: skill.delivery.speed,
        collisionWidth: skill.delivery.collisionWidth,
        maximumDistance: skill.delivery.maximumDistance,
        maximumLifetimeSeconds:
          skill.delivery.maximumLifetimeSeconds,
        travelledDistance: 0,
        elapsedSeconds: 0,
        interception: skill.delivery.interception,
        payload: createSkillProjectilePayload(
          caster,
          skill,
          nextModifiers,
          getActiveSkillDamageMultiplier(caster),
        ),
      })
      events.push({
        type: 'projectile_created',
        projectileId,
        sourceId: caster.instanceId,
      })
      sequence += 1
      continue
    }

    const resolution = resolveInstantSkillEffect(
      nextCombatants,
      nextModifiers,
      caster,
      target.instanceId,
      skill,
      sequence,
      getActiveSkillDamageMultiplier(caster),
      battleConfig,
    )

    nextCombatants = resolution.combatants
    nextModifiers = resolution.modifiers
    sequence = resolution.nextEffectSequence
    events.push(...resolution.events)
  }

  return {
    combatants: nextCombatants,
    modifiers: nextModifiers,
    projectiles: nextProjectiles,
    events,
    nextEffectSequence: sequence,
  }
}

export function tryStartActiveSkills(
  combatants: readonly CombatantState[],
  battleConfig: BattleConfig,
): {
  readonly combatants: readonly CombatantState[]
  readonly startedCombatantIds: ReadonlySet<string>
  readonly events: readonly BattleEvent[]
} {
  const startedCombatantIds = new Set<string>()
  const events: BattleEvent[] = []
  const nextCombatants = combatants.map(
    (combatant): CombatantState => {
    if (
      !combatant.isAlive
      || combatant.activeSkillProgress < 1
      || combatant.currentAction !== null
      || combatant.actionLockRemainingSeconds > 0
      || hasControlEffect(combatant.controls)
    ) {
      return combatant
    }

    const skill = getActiveSkillConfig(combatant)
    const target = selectActiveSkillTarget(
      combatant,
      combatants,
      skill,
    )

    if (
      !target
      || !isTargetInActiveSkillRange(
        combatant,
        target,
        skill,
        battleConfig,
      )
    ) {
      return combatant
    }

    startedCombatantIds.add(combatant.instanceId)
    events.push({
      type: 'active_skill_started',
      casterId: combatant.instanceId,
      targetId: target.instanceId,
      skillId: skill.id,
    })

    return {
      ...combatant,
      activeSkillProgress: 0,
      persistentSkillTargetId:
        (skill.targetLockStrategy as TargetLockStrategy)
        === TARGET_LOCK_STRATEGIES.untilDefeated
          ? target.instanceId
          : combatant.persistentSkillTargetId,
      currentAction: {
        type: 'active_skill',
        skillId: skill.id,
        targetId: target.instanceId,
        remainingSeconds: skill.castSeconds,
      },
    }
    },
  )

  return {
    combatants: nextCombatants,
    startedCombatantIds,
    events,
  }
}
