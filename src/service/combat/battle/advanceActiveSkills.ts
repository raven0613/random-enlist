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
  getActiveSkillDamageSnapshotMultiplier,
} from '../passives/passiveModifiers.ts'
import {
  executePassiveEffects,
} from '../passives/executePassiveEffects.ts'
import {
  createProjectileInterception,
} from './createProjectileInterception.ts'
import {
  getStatusAttributeMultiplier,
  getStatusStacksById,
  hasControlStatus,
} from '../statuses/statusQueries.ts'
import type {
  BattleEvent,
  BattleProjectile,
  CombatantState,
} from './combatTypes.ts'
import {
  executeSkillEffects,
} from '../skills/executeSkillEffects.ts'
import {
  isTargetInActiveSkillRange,
  selectActiveSkillTarget,
} from './selectActiveSkillTarget.ts'
import {
  selectChainTargets,
} from '../skills/selectChainTargets.ts'

function getCastSeconds(
  caster: CombatantState,
  target: CombatantState,
  combatants: readonly CombatantState[],
): number {
  const conditional = caster.resolvedActiveSkill.conditionalCast

  if (!conditional) {
    return caster.resolvedActiveSkill.castSeconds
  }

  const condition = conditional.condition
  let matches: boolean

  if (condition.type === 'target_health_ratio_below') {
    matches = target.currentHealth / target.stats.health
      < condition.ratio
  } else if (condition.type === 'available_chain_targets_below') {
    matches = selectChainTargets({
      combatants,
      excludedTargetIds: [target.instanceId],
      maximumTargets: condition.maximumTargets,
      searchRadius: condition.searchRadius,
      sourceTeamId: caster.teamId,
      startTargetId: target.instanceId,
    }).length < condition.count
  } else {
    matches = (
      getStatusStacksById(caster.statuses)[condition.statusId]
      ?? 0
    ) >= condition.stacks
  }

  return matches
    ? conditional.castSeconds
    : caster.resolvedActiveSkill.castSeconds
}

interface SkillResolutionResult {
  readonly combatants: readonly CombatantState[]
  readonly projectiles: readonly BattleProjectile[]
  readonly events: readonly BattleEvent[]
  readonly nextEffectSequence: number
  readonly remainingSkillEffectExecutions: number
}

export function resolveCompletedActiveSkills(
  combatants: readonly CombatantState[],
  projectiles: readonly BattleProjectile[],
  nextEffectSequence: number,
  battleConfig: BattleConfig,
  battleId: string,
  simulationTimeSeconds: number,
  remainingSkillEffectExecutions:
    number = battleConfig.maximumSkillEffectExecutionsPerStep,
): SkillResolutionResult {
  let nextCombatants = combatants
  let sequence = nextEffectSequence
  let remainingEffectExecutions =
    remainingSkillEffectExecutions
  const nextProjectiles = [...projectiles]
  const events: BattleEvent[] = []

  const castersInStableOrder = [...combatants].sort(
    (first, second) =>
      first.instanceId.localeCompare(second.instanceId),
  )

  for (const originalCaster of castersInStableOrder) {
    const caster = nextCombatants.find(
      ({ instanceId }) =>
        instanceId === originalCaster.instanceId,
    )
    const action = caster?.currentAction ?? null

    if (
      !caster
      || !caster.isAlive
      || action === null
      || action.type !== 'active_skill'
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

    const castSequence = sequence
    const actionId = `action:${castSequence}`
    const castId = `cast:${castSequence}`
    const sourceAttackAttribute =
      caster.stats.attack
      * getStatusAttributeMultiplier(
        caster.statuses,
        'attack',
      )
    const sourceAttackPower =
      sourceAttackAttribute
      * getStatusAttributeMultiplier(
        caster.statuses,
        'damage_dealt',
      )
      * getActiveSkillDamageSnapshotMultiplier(
        caster.passiveCombatProfile,
      )
    const sourceHealingPower =
      sourceAttackAttribute
    const sourceDefensePower =
      caster.stats.defense
      * getStatusAttributeMultiplier(
        caster.statuses,
        'defense',
      )

    sequence += 1

    const castResolution = executeSkillEffects({
      actionId,
      battleConfig,
      battleId,
      castId,
      combatants: nextCombatants,
      deliveryDirection: null,
      effectExecutionBudget: remainingEffectExecutions,
      hitTargetIds: [],
      nextEffectSequence: sequence,
      resolvedSkill: skill,
      selectedTargetId: target.instanceId,
      simulationTimeSeconds,
      sourceAttackAttribute,
      sourceAttackPower,
      sourceDefensePower,
      sourceHealingPower,
      sourceId: caster.instanceId,
      trigger: 'cast_complete',
    })

    nextCombatants = castResolution.combatants
    sequence = castResolution.nextEffectSequence
    remainingEffectExecutions -=
      castResolution.effectExecutions
    events.push(...castResolution.events)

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
        ...createProjectileInterception(skill.delivery),
        payload: {
          type: 'active_skill',
          actionId,
          castId,
          resolvedSkill: skill,
          selectedTargetId: target.instanceId,
          simulationTimeSeconds,
          sourceAttackAttribute,
          sourceAttackPower,
          sourceDefensePower,
          sourceHealingPower,
          sourceStatusStacks:
            getStatusStacksById(caster.statuses),
          projectileStage: 'main',
        },
      })
      events.push({
        type: 'projectile_created',
        projectileId,
        sourceId: caster.instanceId,
      })
      sequence += 1
    }

    const passiveResult = executePassiveEffects({
      battleConfig,
      battleId,
      combatants: nextCombatants,
      effectExecutionBudget: remainingEffectExecutions,
      event: {
        type: 'active_skill_completed',
        actionId,
        sourceId: caster.instanceId,
        targetId: target.instanceId,
      },
      nextEffectSequence: sequence,
    })

    nextCombatants = passiveResult.combatants
    sequence = passiveResult.nextEffectSequence
    remainingEffectExecutions -=
      passiveResult.effectExecutions
    events.push(...passiveResult.events)
  }

  return {
    combatants: nextCombatants,
    projectiles: nextProjectiles,
    events,
    nextEffectSequence: sequence,
    remainingSkillEffectExecutions:
      remainingEffectExecutions,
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
      || hasControlStatus(combatant.statuses)
    ) {
      return combatant
    }

    const skill = getActiveSkillConfig(combatant)
    const target = selectActiveSkillTarget(
      combatant,
      combatants,
      skill,
      battleConfig,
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
      skillId: combatant.activeSkillId,
    })

    return {
      ...combatant,
      activeSkillProgress:
        combatant.passiveCombatProfile
          .activeSkillProgressFloor,
      persistentSkillTargetId:
        (skill.targeting.lockStrategy as TargetLockStrategy)
        === TARGET_LOCK_STRATEGIES.untilDefeated
          ? target.instanceId
          : combatant.persistentSkillTargetId,
      currentAction: {
        type: 'active_skill',
        skillId: combatant.activeSkillId,
        targetId: target.instanceId,
        remainingSeconds:
          getCastSeconds(combatant, target, combatants),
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
