import type {
  ActiveSkillEffectDefinition,
} from '../../../configs/combat/activeSkills.ts'
import type {
  BattleAreaEffect,
  BattleProjectile,
  CombatantState,
} from '../battle/combatTypes.ts'
import type {
  ExecuteSkillEffectsInput,
} from './skillEffectTypes.ts'
import {
  createProjectileInterception,
} from '../battle/createProjectileInterception.ts'

function selectProjectileTarget(
  combatants: readonly CombatantState[],
  source: CombatantState,
  effectTarget: CombatantState,
): CombatantState | null {
  if (effectTarget.isAlive) {
    return effectTarget
  }

  return combatants
    .filter(
      (candidate) =>
        candidate.isAlive
        && candidate.teamId !== source.teamId,
    )
    .sort(
      (first, second) =>
        Math.abs(first.positionX - source.positionX)
        - Math.abs(second.positionX - source.positionX)
        || first.instanceId.localeCompare(second.instanceId),
    )[0] ?? null
}

export function createSpawnedSkillProjectile(
  input: ExecuteSkillEffectsInput,
  combatants: readonly CombatantState[],
  effect: Extract<
    ActiveSkillEffectDefinition,
    { readonly type: 'launch_projectile' }
  >,
  source: CombatantState | null,
  effectTarget: CombatantState,
  sequence: number,
): BattleProjectile | null {
  const target = source
    ? selectProjectileTarget(
        combatants,
        source,
        effectTarget,
      )
    : null
  const delivery = input.resolvedSkill.delivery

  if (!source || !target || delivery.type !== 'projectile') {
    return null
  }

  const direction = target.positionX < source.positionX
    ? -1
    : 1

  return {
    id: `projectile:${sequence}`,
    sourceId: source.instanceId,
    sourceTeamId: source.teamId,
    targetId: target.instanceId,
    positionX: source.positionX,
    direction,
    speed: delivery.speed,
    collisionWidth: delivery.collisionWidth,
    maximumDistance: delivery.maximumDistance,
    maximumLifetimeSeconds: delivery.maximumLifetimeSeconds,
    travelledDistance: 0,
    elapsedSeconds: 0,
    ...createProjectileInterception(delivery),
    payload: {
      type: 'active_skill',
      actionId: input.actionId,
      castId: input.castId,
      resolvedSkill: input.resolvedSkill,
      selectedTargetId: target.instanceId,
      simulationTimeSeconds: input.simulationTimeSeconds,
      sourceAttackAttribute:
        input.sourceAttackAttribute
        ?? input.sourceAttackPower,
      sourceAttackPower: input.sourceAttackPower,
      sourceDefensePower:
        input.sourceDefensePower
        ?? input.sourceAttackPower,
      sourceHealingPower:
        input.sourceHealingPower
        ?? input.sourceAttackPower,
      sourceStatusStacks: input.sourceStatusStacks ?? {},
      projectileStage: effect.spawnedProjectileStage,
    },
  }
}

export function createSkillDamageArea(
  input: ExecuteSkillEffectsInput,
  effect: Extract<
    ActiveSkillEffectDefinition,
    { readonly type: 'create_damage_area' }
  >,
  source: CombatantState | null,
  center: CombatantState,
  sequence: number,
): BattleAreaEffect | null {
  if (!source) {
    return null
  }

  return {
    id: `area:${sequence}`,
    actionId: input.actionId,
    damageSource: {
      type: 'active_skill',
      activeSkillId: input.resolvedSkill.id,
    },
    sourceId: input.sourceId,
    sourceTeamId: source.teamId,
    positionX: center.positionX,
    radius: effect.radius,
    remainingSeconds: effect.durationSeconds,
    intervalSeconds: effect.intervalSeconds,
    nextTickSeconds: effect.intervalSeconds,
    rawDamagePerTick:
      input.sourceAttackPower * effect.damageMultiplierPerTick,
  }
}
