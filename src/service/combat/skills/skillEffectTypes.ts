import type {
  ActiveSkillEffectTrigger,
  ResolvedActiveSkillConfig,
} from '../../../configs/combat/activeSkills.ts'
import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import type {
  BattleEvent,
  BattleAreaEffect,
  BattleProjectile,
  CombatDamageResult,
  CombatantState,
} from '../battle/combatTypes.ts'
import type {
  StatusInstance,
} from '../statuses/statusTypes.ts'

export interface SkillEffectContext {
  readonly actionId: string
  readonly castId: string
  readonly sourceId: string
  readonly sourceStatusStacks?: Readonly<Record<string, number>>
  readonly projectileStage?: string
  readonly selectedTargetId: string
  readonly hitTargetIds: readonly string[]
  readonly damageResults: readonly CombatDamageResult[]
  readonly defeatedTargetIds: readonly string[]
  readonly resolvedSkill: ResolvedActiveSkillConfig
  readonly simulationTimeSeconds: number
}

export interface ExecuteSkillEffectsInput {
  readonly actionId: string
  readonly battleConfig: BattleConfig
  readonly battleId: string
  readonly castId: string
  readonly combatants: readonly CombatantState[]
  readonly deliveryDirection: -1 | 1 | null
  readonly effectExecutionBudget?: number
  readonly hitTargetIds: readonly string[]
  readonly nextEffectSequence: number
  readonly projectileStage?: string
  readonly resolvedSkill: ResolvedActiveSkillConfig
  readonly selectedTargetId: string
  readonly simulationTimeSeconds: number
  readonly sourceAttackAttribute?: number
  readonly sourceAttackPower: number
  readonly sourceDefensePower?: number
  readonly sourceHealingPower?: number
  readonly sourceId: string
  readonly sourceStatusStacks?: Readonly<Record<string, number>>
  readonly trigger: ActiveSkillEffectTrigger
  readonly triggerStatuses?: readonly StatusInstance[]
  readonly triggerStatusId?: string
}

export interface SkillEffectExecutionResult {
  readonly combatants: readonly CombatantState[]
  readonly events: readonly BattleEvent[]
  readonly nextEffectSequence: number
  readonly effectExecutions: number
  readonly spawnedAreas: readonly BattleAreaEffect[]
  readonly spawnedProjectiles: readonly BattleProjectile[]
  readonly context: SkillEffectContext
}
