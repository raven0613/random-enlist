import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import {
  calculateFinalDamage,
} from './combatMath.ts'
import {
  getStatusAttributeMultiplier,
  removeSleepAfterDamage,
} from '../statuses/statusQueries.ts'
import {
  getConditionalPassiveDamageMultiplier,
} from '../passives/passiveModifiers.ts'
import type {
  BattleDamageEvent,
  BattleEvent,
  CombatDamageRequest,
  CombatDamageResult,
  CombatantState,
} from './combatTypes.ts'
import type {
  StatusInstance,
} from '../statuses/statusTypes.ts'
import {
  recordFirstAttacker,
} from './defense/defenseRelationships.ts'

interface FinalDamageApplication {
  readonly combatant: CombatantState
  readonly shieldAbsorbed: number
  readonly actualHealthDamage: number
  readonly defeated: boolean
}

export function createDamageEvent(
  result: CombatDamageResult,
): BattleDamageEvent {
  return {
    ...result,
    type: 'damage',
    damage: result.finalDamage,
    damageSource:
      result.damageSource
      ?? {
        type: 'system',
        sourceId: result.actionId,
      },
  }
}

export function applyFinalDamageToCombatant(
  target: CombatantState,
  finalDamage: number,
  battleConfig: BattleConfig,
): FinalDamageApplication {
  let remainingDamage = Math.max(0, finalDamage)
  let shieldAbsorbed = 0
  const lethalProtectionIds = target.statuses.flatMap((status) =>
    status.payload.type === 'shield'
    && status.remainingShield !== null
    && status.remainingShield > 0
    && status.payload.lethalProtectionId
      ? [status.payload.lethalProtectionId]
      : []
  )
  const statuses: StatusInstance[] = []

  for (const status of target.statuses) {
    if (
      status.payload.type !== 'shield'
      || status.remainingShield === null
      || status.remainingShield <= 0
      || remainingDamage <= 0
    ) {
      statuses.push(status)
      continue
    }

    const absorbed = Math.min(
      remainingDamage,
      status.remainingShield,
    )
    const remainingShield =
      status.remainingShield - absorbed

    remainingDamage -= absorbed
    shieldAbsorbed += absorbed

    if (remainingShield > Number.EPSILON) {
      statuses.push({
        ...status,
        remainingShield,
      })
    }
  }

  let actualHealthDamage = Math.min(
    target.currentHealth,
    remainingDamage,
  )
  const lethalProtectionId = lethalProtectionIds.find(
    (protectionId) =>
      !target.consumedBattleMechanicIds.includes(protectionId),
  )
  const wouldBeDefeated =
    target.currentHealth > 0
    && actualHealthDamage >= target.currentHealth

  if (wouldBeDefeated && lethalProtectionId) {
    actualHealthDamage = Math.max(
      0,
      target.currentHealth - 1,
    )
  }

  const currentHealth = Math.max(
    0,
    target.currentHealth - actualHealthDamage,
  )
  const statusesAfterSleep = removeSleepAfterDamage(
    statuses,
    actualHealthDamage,
  )
  const wokeFromSleep =
    statusesAfterSleep.length !== statuses.length

  return {
    combatant: {
      ...target,
      currentHealth,
      statuses: statusesAfterSleep,
      consumedBattleMechanicIds:
        wouldBeDefeated && lethalProtectionId
          ? [
              ...target.consumedBattleMechanicIds,
              lethalProtectionId,
            ]
          : target.consumedBattleMechanicIds,
      actionLockRemainingSeconds: wokeFromSleep
        ? Math.max(
            target.actionLockRemainingSeconds,
            battleConfig.controlRecoveryActionIntervalSeconds,
          )
        : target.actionLockRemainingSeconds,
      isAlive: currentHealth > 0,
    },
    shieldAbsorbed,
    actualHealthDamage,
    defeated: target.isAlive && currentHealth <= 0,
  }
}

export function applyDamage(
  combatants: readonly CombatantState[],
  request: CombatDamageRequest,
  battleConfig: BattleConfig,
): {
  readonly combatants: readonly CombatantState[]
  readonly damageResult: CombatDamageResult | null
  readonly event: BattleEvent | null
} {
  const target = combatants.find(
    ({ instanceId }) => instanceId === request.targetId,
  )

  if (!target?.isAlive) {
    return {
      combatants,
      damageResult: null,
      event: null,
    }
  }

  const damage = calculateCombatDamage(
    combatants,
    request,
    battleConfig,
  )

  if (damage === null) {
    return {
      combatants,
      damageResult: null,
      event: null,
    }
  }

  const application = applyFinalDamageToCombatant(
    target,
    damage,
    battleConfig,
  )
  const damageResult = {
    ...request,
    finalDamage: damage,
    shieldAbsorbed: application.shieldAbsorbed,
    actualHealthDamage: application.actualHealthDamage,
    defeated: application.defeated,
  } satisfies CombatDamageResult

  if (
    application.actualHealthDamage <= 0
    && application.shieldAbsorbed <= 0
  ) {
    return {
      combatants,
      damageResult,
      event: createDamageEvent(damageResult),
    }
  }

  const damagedCombatants = combatants.map((combatant) =>
    combatant.instanceId === request.targetId
      ? application.combatant
      : combatant
  )

  return {
    combatants: recordFirstAttacker(
      damagedCombatants,
      request.sourceId,
      request.targetId,
      battleConfig,
    ),
    damageResult,
    event: createDamageEvent(damageResult),
  }
}

export function calculateCombatDamage(
  combatants: readonly CombatantState[],
  request: CombatDamageRequest,
  battleConfig: BattleConfig,
  includeDefeatedTarget = false,
): number | null {
  const source = combatants.find(
    ({ instanceId }) => instanceId === request.sourceId,
  )
  const target = combatants.find(
    ({ instanceId }) => instanceId === request.targetId,
  )

  if (
    !target
    || (!target.isAlive && !includeDefeatedTarget)
  ) {
    return null
  }

  const targetHealthRatio =
    target.currentHealth / target.stats.health
  const passiveDamageMultiplier = source
    ? getConditionalPassiveDamageMultiplier(
        source.passiveCombatProfile,
        request.kind,
        targetHealthRatio,
      )
    : 1
  const basicAttackDamageTakenMultiplier =
    request.kind === 'basic_attack'
      ? getStatusAttributeMultiplier(
          target.statuses,
          'basic_attack_damage_taken',
        )
      : 1

  return calculateFinalDamage(
    request.rawDamage
      * passiveDamageMultiplier
      * getStatusAttributeMultiplier(
        target.statuses,
        'damage_taken',
      )
      * basicAttackDamageTakenMultiplier,
    target,
    battleConfig,
  )
}

export function applyDamageToTargets(
  combatants: readonly CombatantState[],
  request: Omit<CombatDamageRequest, 'targetId'>,
  targetIds: readonly string[],
  battleConfig: BattleConfig,
): {
  readonly combatants: readonly CombatantState[]
  readonly damageResults: readonly CombatDamageResult[]
  readonly events: readonly BattleEvent[]
} {
  let nextCombatants = combatants
  const damageResults: CombatDamageResult[] = []
  const events: BattleEvent[] = []

  for (const targetId of targetIds) {
    const damageResult = applyDamage(
      nextCombatants,
      {
        ...request,
        targetId,
      },
      battleConfig,
    )

    nextCombatants = damageResult.combatants

    if (damageResult.damageResult) {
      damageResults.push(damageResult.damageResult)
    }

    if (damageResult.event) {
      events.push(damageResult.event)
    }
  }

  return {
    combatants: nextCombatants,
    damageResults,
    events,
  }
}
