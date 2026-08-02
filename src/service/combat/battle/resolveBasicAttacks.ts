import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import {
  getBasicAttackConfig,
} from './combatConfigLookup.ts'
import {
  isTargetInBasicAttackRange,
} from './combatMath.ts'
import {
  getStatusAttributeMultiplier,
  hasControlStatus,
} from '../statuses/statusQueries.ts'
import {
  applyFinalDamageToCombatant,
  calculateCombatDamage,
  createDamageEvent,
} from './applyCombatDamage.ts'
import type {
  BattleEvent,
  BattleProjectile,
  CombatantState,
} from './combatTypes.ts'
import {
  executeBasicAttackReceivedEffects,
} from '../skills/executeBasicAttackReceivedEffects.ts'
import {
  executeDamageGroupPassives,
  executePassiveEffects,
} from '../passives/executePassiveEffects.ts'
import type {
  PassiveDamageRecord,
} from '../passives/passiveEffectEvents.ts'
import {
  recordFirstAttacker,
} from './defense/defenseRelationships.ts'

interface BasicAttackResolution {
  readonly combatants: readonly CombatantState[]
  readonly projectiles: readonly BattleProjectile[]
  readonly events: readonly BattleEvent[]
  readonly nextEffectSequence: number
  readonly remainingSkillEffectExecutions: number
}

export function resolveBasicAttacks(
  combatants: readonly CombatantState[],
  projectiles: readonly BattleProjectile[],
  nextEffectSequence: number,
  battleConfig: BattleConfig,
  battleId: string,
  simulationTimeSeconds: number,
  remainingSkillEffectExecutions:
    number = battleConfig.maximumSkillEffectExecutionsPerStep,
): BasicAttackResolution {
  const combatantsById = new Map(
    combatants.map((combatant) => [
      combatant.instanceId,
      combatant,
    ]),
  )
  const attackingIds = new Set<string>()
  const receivedMeleeAttacks: {
    readonly actionId: string
    readonly attackerId: string
    readonly basicAttackId: CombatantState['basicAttackId']
    readonly finalDamage: number
    readonly rawDamage: number
    readonly targetId: string
  }[] = []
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
      || hasControlStatus(attacker.statuses)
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
      * getStatusAttributeMultiplier(
        attacker.statuses,
        'attack',
      )
      * getStatusAttributeMultiplier(
        attacker.statuses,
        'damage_dealt',
      )
      * getStatusAttributeMultiplier(
        attacker.statuses,
        'basic_attack_damage_dealt',
      )
    const actionId =
      `basic-attack:${battleId}:${simulationTimeSeconds}:${attacker.instanceId}`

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
          type: 'basic_attack_damage',
          actionId,
          basicAttackId: attack.id,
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

    const damage = calculateCombatDamage(
      combatants,
      {
        actionId,
        sourceId: attacker.instanceId,
        targetId: target.instanceId,
        kind: 'basic_attack',
        damageSource: {
          type: 'basic_attack',
          basicAttackId: attack.id,
        },
        rawDamage,
      },
      battleConfig,
    )

    if (damage === null) {
      continue
    }
    receivedMeleeAttacks.push({
      actionId,
      attackerId: attacker.instanceId,
      basicAttackId: attack.id,
      finalDamage: damage,
      rawDamage,
      targetId: target.instanceId,
    })

    events.push({
      type: 'basic_attack',
      attackerId: attacker.instanceId,
      targetId: target.instanceId,
      damage,
    })
  }

  const attacksInStableOrder = [...receivedMeleeAttacks].sort(
    (first, second) =>
      first.attackerId.localeCompare(second.attackerId)
      || first.actionId.localeCompare(second.actionId),
  )
  const damageRecordByActionId =
    new Map<string, PassiveDamageRecord>()
  let nextCombatants: readonly CombatantState[] = combatants

  for (const attack of attacksInStableOrder) {
    const target = nextCombatants.find(
      ({ instanceId }) => instanceId === attack.targetId,
    )

    if (!target) {
      continue
    }

    const application = applyFinalDamageToCombatant(
      target,
      attack.finalDamage,
      battleConfig,
    )
    const damageResult = {
        actionId: attack.actionId,
        sourceId: attack.attackerId,
        targetId: attack.targetId,
        kind: 'basic_attack',
        damageSource: {
          type: 'basic_attack',
          basicAttackId: attack.basicAttackId,
        },
        rawDamage: attack.rawDamage,
        finalDamage: attack.finalDamage,
        shieldAbsorbed: application.shieldAbsorbed,
        actualHealthDamage: application.actualHealthDamage,
        defeated: application.defeated,
      } as const
    damageRecordByActionId.set(attack.actionId, {
      damageResult,
      targetHealthBeforeDamage: target.currentHealth,
    })
    events.push(createDamageEvent(damageResult))
    nextCombatants = nextCombatants.map((combatant) =>
      combatant.instanceId === target.instanceId
        ? application.combatant
        : combatant
    )
    nextCombatants = recordFirstAttacker(
      nextCombatants,
      attack.attackerId,
      attack.targetId,
      battleConfig,
    )
  }

  nextCombatants = nextCombatants.map((combatant) =>
    attackingIds.has(combatant.instanceId)
      ? {
          ...combatant,
          basicAttackProgress: 0,
          actionLockRemainingSeconds: Math.max(
            combatant.actionLockRemainingSeconds,
            battleConfig.minimumActionIntervalSeconds,
          ),
        }
      : combatant
  )
  let remainingEffectExecutions =
    remainingSkillEffectExecutions

  for (const receivedAttack of attacksInStableOrder) {
    const damageRecord = damageRecordByActionId.get(
      receivedAttack.actionId,
    )
    const passiveResult = damageRecord
      ? executePassiveEffects({
            battleConfig,
            battleId,
            combatants: nextCombatants,
            effectExecutionBudget:
              remainingEffectExecutions,
            event: {
              type: 'damage_completed',
              ...damageRecord,
              groupId: receivedAttack.actionId,
            },
            nextEffectSequence: sequence,
          })
        : {
            combatants: nextCombatants,
            events: [],
            nextEffectSequence: sequence,
            effectExecutions: 0,
          }

    nextCombatants = passiveResult.combatants
    sequence = passiveResult.nextEffectSequence
    remainingEffectExecutions -=
      passiveResult.effectExecutions
    events.push(...passiveResult.events)
    const damageGroupResult = damageRecord
      ? executeDamageGroupPassives({
          actionId: receivedAttack.actionId,
          battleConfig,
          battleId,
          combatants: nextCombatants,
          damageRecords: [damageRecord],
          effectExecutionBudget:
            remainingEffectExecutions,
          groupId: receivedAttack.actionId,
          nextEffectSequence: sequence,
          sourceId: receivedAttack.attackerId,
        })
      : {
          combatants: nextCombatants,
          events: [],
          nextEffectSequence: sequence,
          effectExecutions: 0,
        }
    nextCombatants = damageGroupResult.combatants
    sequence = damageGroupResult.nextEffectSequence
    remainingEffectExecutions -=
      damageGroupResult.effectExecutions
    events.push(...damageGroupResult.events)

    const reaction = executeBasicAttackReceivedEffects({
      attackerId: receivedAttack.attackerId,
      targetId: receivedAttack.targetId,
      battleConfig,
      battleId,
      combatants: nextCombatants,
      effectExecutionBudget: remainingEffectExecutions,
      nextEffectSequence: sequence,
      simulationTimeSeconds,
    })

    nextCombatants = reaction.combatants
    sequence = reaction.nextEffectSequence
    remainingEffectExecutions -= reaction.effectExecutions
    events.push(...reaction.events)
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
