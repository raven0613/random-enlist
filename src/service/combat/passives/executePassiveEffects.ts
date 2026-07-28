import type {
  PassiveAbilityReactionAction,
} from '../../../configs/combat/passiveAbilities.ts'
import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import type {
  BattleEvent,
  CombatDamageRequest,
  CombatDamageResult,
  CombatantState,
} from '../battle/combatTypes.ts'
import {
  applyDamage,
} from '../battle/applyCombatDamage.ts'
import {
  applyHealing,
} from '../battle/applyCombatHealing.ts'
import {
  applyStatus,
} from '../statuses/applyStatus.ts'
import {
  createStatusAppliedEvents,
} from '../statuses/createStatusAppliedEvents.ts'
import {
  getStatusAttributeMultiplier,
} from '../statuses/statusQueries.ts'
import {
  getPassiveEffectKey,
  getPassiveReactionCandidates,
  shouldExecutePassiveReaction,
} from './passiveReactionMatching.ts'
import type {
  PassiveReactionCandidate,
} from './passiveReactionMatching.ts'
import {
  getPassiveEventActionId,
  getPassiveEventGroupId,
  getPassiveEventSourceId,
  getPassiveEventTargetId,
} from './passiveEffectEvents.ts'
import type {
  PassiveEffectEvent,
  PassiveDamageRecord,
} from './passiveEffectEvents.ts'

interface ExecutePassiveEffectsInput {
  readonly battleConfig: BattleConfig
  readonly battleId: string
  readonly combatants: readonly CombatantState[]
  readonly effectExecutionBudget: number
  readonly event: PassiveEffectEvent
  readonly nextEffectSequence: number
  readonly effectChain?: readonly string[]
}

export interface PassiveEffectExecutionResult {
  readonly combatants: readonly CombatantState[]
  readonly events: readonly BattleEvent[]
  readonly nextEffectSequence: number
  readonly effectExecutions: number
}

interface ApplyDamageWithPassiveEffectsInput {
  readonly battleConfig: BattleConfig
  readonly battleId: string
  readonly combatants: readonly CombatantState[]
  readonly effectExecutionBudget: number
  readonly nextEffectSequence: number
  readonly request: CombatDamageRequest
  readonly effectChain?: readonly string[]
}

export interface PassiveDamageExecutionResult
  extends PassiveEffectExecutionResult {
  readonly damageResult: CombatDamageResult | null
}

function resolveActionTargetId(
  candidate: PassiveReactionCandidate,
  event: PassiveEffectEvent,
  matchedTargetId?: string,
): string {
  if (
    matchedTargetId
    && candidate.reaction.target === 'event_target'
  ) {
    return matchedTargetId
  }

  switch (candidate.reaction.target) {
    case 'source':
      return candidate.holderId
    case 'event_source':
      return getPassiveEventSourceId(event)
    case 'event_target':
      return getPassiveEventTargetId(event)
  }
}

function createBudgetError(
  input: ExecutePassiveEffectsInput,
  candidate: PassiveReactionCandidate,
  effectChain: readonly string[],
): Error {
  return new Error(
    `Battle ${input.battleId} passive execution budget exceeded `
    + `for source ${candidate.holderId}, passive `
    + `${candidate.passiveAbilityId}, effect `
    + `${candidate.reaction.effectId}, chain `
    + effectChain.join(' -> '),
  )
}

function executeAction(
  input: ExecutePassiveEffectsInput,
  combatants: readonly CombatantState[],
  candidate: PassiveReactionCandidate,
  action: PassiveAbilityReactionAction,
  targetId: string,
  nextEffectSequence: number,
  remainingBudget: number,
  effectChain: readonly string[],
): PassiveEffectExecutionResult {
  if (remainingBudget <= 0) {
    throw createBudgetError(input, candidate, effectChain)
  }

  const source = combatants.find(
    ({ instanceId }) =>
      instanceId === candidate.holderId,
  )
  const target = combatants.find(
    ({ instanceId }) => instanceId === targetId,
  )

  if (!source || !target) {
    return {
      combatants,
      events: [],
      nextEffectSequence,
      effectExecutions: 1,
    }
  }

  if (action.type === 'damage') {
    const targetHealthBeforeDamage = target.currentHealth
    const rawDamage =
      source.stats.attack
      * getStatusAttributeMultiplier(
        source.statuses,
        'attack',
      )
      * getStatusAttributeMultiplier(
        source.statuses,
        'damage_dealt',
      )
      * action.attackMultiplier
    const damage = applyDamage(
      combatants,
      {
        actionId: getPassiveEventActionId(input.event),
        sourceId: source.instanceId,
        targetId,
        kind: 'passive',
        damageSource: {
          type: 'passive_ability',
          passiveAbilityId: candidate.passiveAbilityId,
        },
        rawDamage,
      },
      input.battleConfig,
    )

    if (!damage.damageResult) {
      return {
        combatants: damage.combatants,
        events: damage.event ? [damage.event] : [],
        nextEffectSequence,
        effectExecutions: 1,
      }
    }

    const nested = executePassiveEffects({
      ...input,
      combatants: damage.combatants,
      effectExecutionBudget: remainingBudget - 1,
      event: {
        type: 'damage_completed',
        damageResult: damage.damageResult,
        targetHealthBeforeDamage,
        groupId: getPassiveEventGroupId(input.event),
      },
      nextEffectSequence,
      effectChain,
    })
    const completedGroup = executeDamageGroupPassives({
      battleConfig: input.battleConfig,
      battleId: input.battleId,
      combatants: nested.combatants,
      damageRecords: [{
        damageResult: damage.damageResult,
        targetHealthBeforeDamage,
      }],
      effectChain,
      effectExecutionBudget:
        remainingBudget - 1 - nested.effectExecutions,
      groupId: getPassiveEventGroupId(input.event),
      actionId: getPassiveEventActionId(input.event),
      nextEffectSequence: nested.nextEffectSequence,
      sourceId: source.instanceId,
    })

    return {
      combatants: completedGroup.combatants,
      events: [
        ...(damage.event ? [damage.event] : []),
        ...nested.events,
        ...completedGroup.events,
      ],
      nextEffectSequence:
        completedGroup.nextEffectSequence,
      effectExecutions:
        1
        + nested.effectExecutions
        + completedGroup.effectExecutions,
    }
  }

  if (action.type === 'heal_max_health_ratio') {
    const healing = applyHealing({
      combatants,
      effectSource: {
        type: 'passive_ability',
        passiveAbilityId: candidate.passiveAbilityId,
      },
      requestedAmount:
        target.stats.health * action.maxHealthRatio,
      sourceId: source.instanceId,
      targetId,
    })

    return {
      combatants: healing.combatants,
      events: healing.event ? [healing.event] : [],
      nextEffectSequence,
      effectExecutions: 1,
    }
  }

  if (action.type === 'grant_active_skill_progress') {
    return {
      combatants: combatants.map((combatant) =>
        combatant.instanceId === targetId
          ? {
              ...combatant,
              activeSkillProgress: Math.min(
                1,
                combatant.activeSkillProgress + action.ratio,
              ),
            }
          : combatant
      ),
      events: [],
      nextEffectSequence,
      effectExecutions: 1,
    }
  }

  const statusResult = applyStatus({
    definition: action.status,
    damageSource: {
      type: 'passive_ability',
      passiveAbilityId: candidate.passiveAbilityId,
    },
    instanceId: `status:${nextEffectSequence}`,
    sourceAttackAttribute:
      source.stats.attack
      * getStatusAttributeMultiplier(
        source.statuses,
        'attack',
      ),
    sourceAttackPower:
      source.stats.attack
      * getStatusAttributeMultiplier(
        source.statuses,
        'attack',
      )
      * getStatusAttributeMultiplier(
        source.statuses,
        'damage_dealt',
      ),
    sourceDefensePower:
      source.stats.defense
      * getStatusAttributeMultiplier(
        source.statuses,
        'defense',
      ),
    sourceHealingPower:
      source.stats.attack
      * getStatusAttributeMultiplier(
        source.statuses,
        'attack',
      ),
    sourceId: source.instanceId,
    target,
  })

  return {
    combatants: combatants.map((combatant) =>
      combatant.instanceId === targetId
        ? statusResult.combatant
        : combatant
    ),
    events: createStatusAppliedEvents(statusResult.status),
    nextEffectSequence: nextEffectSequence + 1,
    effectExecutions: 1,
  }
}

export function executePassiveEffects(
  input: ExecutePassiveEffectsInput,
): PassiveEffectExecutionResult {
  let combatants = input.combatants
  let nextEffectSequence = input.nextEffectSequence
  let effectExecutions = 0
  const events: BattleEvent[] = []

  for (
    const candidate
    of getPassiveReactionCandidates(combatants)
  ) {
    const effectKey = getPassiveEffectKey(candidate)
    const effectChain = [
      ...(input.effectChain ?? []),
      effectKey,
    ]

    if (input.effectChain?.includes(effectKey)) {
      continue
    }

    const decision = shouldExecutePassiveReaction(
      candidate,
      input.event,
      combatants,
    )
    combatants = decision.combatants

    if (!decision.shouldExecute) {
      continue
    }

    for (const action of candidate.reaction.actions) {
      const actionResult = executeAction(
        input,
        combatants,
        candidate,
        action,
        resolveActionTargetId(
          candidate,
          input.event,
          decision.actionTargetId,
        ),
        nextEffectSequence,
        input.effectExecutionBudget - effectExecutions,
        effectChain,
      )

      combatants = actionResult.combatants
      nextEffectSequence = actionResult.nextEffectSequence
      effectExecutions += actionResult.effectExecutions
      events.push(...actionResult.events)
    }
  }

  return {
    combatants,
    events,
    nextEffectSequence,
    effectExecutions,
  }
}

export function applyDamageWithPassiveEffects(
  input: ApplyDamageWithPassiveEffectsInput,
): PassiveDamageExecutionResult {
  const targetHealthBeforeDamage =
    input.combatants.find(
      ({ instanceId }) =>
        instanceId === input.request.targetId,
    )?.currentHealth ?? 0
  const damage = applyDamage(
    input.combatants,
    input.request,
    input.battleConfig,
  )

  if (!damage.damageResult) {
    return {
      combatants: damage.combatants,
      damageResult: null,
      events: damage.event ? [damage.event] : [],
      nextEffectSequence: input.nextEffectSequence,
      effectExecutions: 0,
    }
  }

  const passive = executePassiveEffects({
    battleConfig: input.battleConfig,
    battleId: input.battleId,
    combatants: damage.combatants,
    effectExecutionBudget: input.effectExecutionBudget,
    event: {
      type: 'damage_completed',
      damageResult: damage.damageResult,
      targetHealthBeforeDamage,
    },
    nextEffectSequence: input.nextEffectSequence,
    effectChain: input.effectChain,
  })

  return {
    ...passive,
    damageResult: damage.damageResult,
    events: [
      ...(damage.event ? [damage.event] : []),
      ...passive.events,
    ],
  }
}

interface ExecuteDamageGroupPassivesInput {
  readonly battleConfig: BattleConfig
  readonly battleId: string
  readonly combatants: readonly CombatantState[]
  readonly damageRecords: readonly PassiveDamageRecord[]
  readonly effectChain?: readonly string[]
  readonly effectExecutionBudget: number
  readonly groupId: string
  readonly actionId: string
  readonly nextEffectSequence: number
  readonly sourceId: string
}

export function executeDamageGroupPassives(
  input: ExecuteDamageGroupPassivesInput,
): PassiveEffectExecutionResult {
  if (input.damageRecords.length === 0) {
    return {
      combatants: input.combatants,
      events: [],
      nextEffectSequence: input.nextEffectSequence,
      effectExecutions: 0,
    }
  }

  return executePassiveEffects({
    battleConfig: input.battleConfig,
    battleId: input.battleId,
    combatants: input.combatants,
    effectExecutionBudget: input.effectExecutionBudget,
    event: {
      type: 'damage_group_completed',
      actionId: input.actionId,
      groupId: input.groupId,
      sourceId: input.sourceId,
      damageRecords: input.damageRecords,
    },
    nextEffectSequence: input.nextEffectSequence,
    effectChain: input.effectChain,
  })
}
