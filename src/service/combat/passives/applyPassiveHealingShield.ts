import type {
  PassiveAbilityReactionAction,
} from '../../../configs/combat/passiveAbilities.ts'
import type {
  BattleEvent,
  CombatantState,
} from '../battle/combatTypes.ts'
import {
  applyStatus,
} from '../statuses/applyStatus.ts'
import {
  createStatusAppliedEvents,
} from '../statuses/createStatusAppliedEvents.ts'
import type {
  PassiveEffectEvent,
} from './passiveEffectEvents.ts'

type HealingShieldAction = Extract<
  PassiveAbilityReactionAction,
  { readonly type: 'apply_healing_ratio_shield' }
>

interface ApplyPassiveHealingShieldInput {
  readonly action: HealingShieldAction
  readonly combatants: readonly CombatantState[]
  readonly event: PassiveEffectEvent
  readonly nextEffectSequence: number
  readonly passiveAbilityId: string
  readonly source: CombatantState
  readonly target: CombatantState
}

export function applyPassiveHealingShield(
  input: ApplyPassiveHealingShieldInput,
): {
  readonly combatants: readonly CombatantState[]
  readonly events: readonly BattleEvent[]
  readonly nextEffectSequence: number
} {
  if (input.event.type !== 'healing_completed') {
    return {
      combatants: input.combatants,
      events: [],
      nextEffectSequence: input.nextEffectSequence,
    }
  }

  const amount = Math.min(
    input.event.actualHealing * input.action.healingRatio,
    input.target.stats.health
      * input.action.maximumHealthRatio,
  )
  const existing = input.target.statuses.find(
    ({ statusId, sourceId }) =>
      statusId === input.action.statusId
      && sourceId === input.source.instanceId,
  )
  const applied = applyStatus({
    definition: {
      statusId: input.action.statusId,
      tags: ['buff'],
      durationSeconds: input.action.durationSeconds,
      maximumStacks: 1,
      stackingGroup: input.action.statusId,
      stackingScope: 'per_source_target',
      stackingPolicy: 'refresh_by_source',
      sourceDeathPolicy: 'persist',
      payload: {
        type: 'shield',
        amountMultiplier: 0,
        scalingAttribute: 'attack',
        absoluteAmount: amount,
      },
    },
    damageSource: {
      type: 'passive_ability',
      passiveAbilityId: input.passiveAbilityId,
    },
    instanceId: `status:${input.nextEffectSequence}`,
    sourceAttackPower: input.source.stats.attack,
    sourceId: input.source.instanceId,
    target: input.target,
  })
  const remainingShield = Math.max(
    existing?.remainingShield ?? 0,
    amount,
  )
  const combatant = {
    ...applied.combatant,
    statuses: applied.combatant.statuses.map((status) =>
      status.id === applied.status.id
        ? {
            ...status,
            remainingSeconds: input.action.durationSeconds,
            remainingShield,
          }
        : status
    ),
  }
  const status = combatant.statuses.find(
    ({ id }) => id === applied.status.id,
  ) ?? applied.status

  return {
    combatants: input.combatants.map((candidate) =>
      candidate.instanceId === input.target.instanceId
        ? combatant
        : candidate
    ),
    events: createStatusAppliedEvents(status),
    nextEffectSequence: input.nextEffectSequence + 1,
  }
}
