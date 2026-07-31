import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import type {
  BattleEvent,
  CombatDamageRequest,
  CombatDamageResult,
  CombatantState,
} from '../battle/combatTypes.ts'
import type {
  PassiveEffectEvent,
} from './passiveEffectEvents.ts'

export interface ExecutePassiveEffectsInput {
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

export interface ApplyDamageWithPassiveEffectsInput {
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
