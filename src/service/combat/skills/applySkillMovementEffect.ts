import type {
  ActiveSkillEffectDefinition,
} from '../../../configs/combat/activeSkills.ts'
import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import {
  applyDamageWithPassiveEffects,
} from '../passives/applyDamageWithPassiveEffects.ts'
import {
  getDistanceBetweenCombatantEdges,
} from '../battle/combatMath.ts'
import type {
  BattleEvent,
  CombatDamageResult,
  CombatantState,
} from '../battle/combatTypes.ts'
import {
  applyForcedDisplacements,
  separateTeamCombatants,
} from '../battle/separateTeamCombatants.ts'

interface ApplyForcedDisplacementInput {
  readonly actionId: string
  readonly activeSkillId: string
  readonly battleConfig: BattleConfig
  readonly battleId: string
  readonly combatants: readonly CombatantState[]
  readonly deliveryDirection: number | null
  readonly effect: Extract<
    ActiveSkillEffectDefinition,
    { readonly type: 'forced_displacement' }
  >
  readonly effectExecutionBudget: number
  readonly source: CombatantState | null
  readonly impactTarget: CombatantState | null
  readonly sourceAttackPower: number
  readonly sourceId: string
  readonly target: CombatantState
  readonly nextEffectSequence: number
}

interface MovementEffectResult {
  readonly combatants: readonly CombatantState[]
  readonly events: readonly BattleEvent[]
  readonly damageResults: readonly CombatDamageResult[]
  readonly effectExecutions: number
  readonly nextEffectSequence: number
}

function findCollisionTarget(
  combatants: readonly CombatantState[],
  target: CombatantState,
  direction: number,
  movementDistance: number,
): CombatantState | null {
  return combatants
    .filter(
      (candidate) =>
        candidate.isAlive
        && candidate.teamId === target.teamId
        && candidate.instanceId !== target.instanceId
        && (
          candidate.positionX - target.positionX
        ) * direction > 0
        && Math.abs(
          candidate.positionX - target.positionX,
        ) <= movementDistance
          + (
            candidate.unitWidth + target.unitWidth
          ) / 2,
    )
    .sort(
      (first, second) =>
        Math.abs(first.positionX - target.positionX)
        - Math.abs(second.positionX - target.positionX)
        || first.instanceId.localeCompare(second.instanceId),
    )[0] ?? null
}

function applyCollisionDamage(
  input: ApplyForcedDisplacementInput,
  collisionTarget: CombatantState | null,
): MovementEffectResult {
  if (!input.effect.collisionDamage || !collisionTarget) {
    return {
      combatants: input.combatants,
      events: [],
      damageResults: [],
      effectExecutions: 0,
      nextEffectSequence: input.nextEffectSequence,
    }
  }

  let combatants = input.combatants
  const events: BattleEvent[] = []
  const damageResults: CombatDamageResult[] = []
  let effectExecutions = 0
  let nextEffectSequence = input.nextEffectSequence

  for (const targetId of [
    input.target.instanceId,
    collisionTarget.instanceId,
  ]) {
    const result = applyDamageWithPassiveEffects({
      battleConfig: input.battleConfig,
      battleId: input.battleId,
      combatants,
      effectExecutionBudget:
        input.effectExecutionBudget - effectExecutions,
      nextEffectSequence,
      request: {
        actionId: input.actionId,
        sourceId: input.sourceId,
        targetId,
        kind: 'active_skill',
        damageSource: {
          type: 'active_skill',
          activeSkillId: input.activeSkillId,
        },
        rawDamage:
          input.sourceAttackPower
          * input.effect.collisionDamage.damageMultiplier,
      },
    })

    combatants = result.combatants
    effectExecutions += result.effectExecutions
    nextEffectSequence = result.nextEffectSequence
    events.push(...result.events)

    if (result.damageResult) {
      damageResults.push(result.damageResult)
    }
  }

  return {
    combatants,
    events,
    effectExecutions,
    nextEffectSequence,
    damageResults,
  }
}

export function applySkillForcedDisplacement(
  input: ApplyForcedDisplacementInput,
): MovementEffectResult {
  const { effect, source, target } = input

  if (!target.isAlive) {
    return {
      combatants: input.combatants,
      events: [],
      damageResults: [],
      effectExecutions: 0,
      nextEffectSequence: input.nextEffectSequence,
    }
  }

  const origin = effect.origin === 'impact'
    ? input.impactTarget
    : source
  const baseDirection =
    origin && target.positionX !== origin.positionX
      ? target.positionX < origin.positionX
        ? -1
        : 1
      : input.deliveryDirection
        ?? (
          source && target.positionX < source.positionX
            ? -1
            : 1
        )
  const direction = effect.direction === 'away_from_source'
    ? baseDirection
    : -baseDirection
  const movementDistance =
    effect.direction === 'toward_source' && origin
      ? Math.min(
          effect.distance,
          getDistanceBetweenCombatantEdges(origin, target),
        )
      : effect.distance
  const collisionTarget = effect.collisionDamage
    && movementDistance > 0
    ? findCollisionTarget(
        input.combatants,
        target,
        direction,
        movementDistance,
      )
    : null
  const collision = applyCollisionDamage(
    input,
    collisionTarget,
  )
  const distance = direction * movementDistance
  let combatants = applyForcedDisplacements(
    collision.combatants,
    [{
      combatantId: target.instanceId,
      distance,
    }],
    input.battleConfig,
  )
  const displacedTarget = combatants.find(
    ({ instanceId }) => instanceId === target.instanceId,
  )
  const actualDistance = displacedTarget
    ? displacedTarget.positionX - target.positionX
    : 0

  combatants = separateTeamCombatants(
    combatants,
    target.teamId,
    input.battleConfig,
  )

  return {
    combatants,
    damageResults: collision.damageResults,
    effectExecutions: collision.effectExecutions,
    events: [
      ...collision.events,
      {
        type: 'forced_displacement',
        sourceId: input.sourceId,
        targetId: target.instanceId,
        distance: actualDistance,
      },
    ],
    nextEffectSequence: collision.nextEffectSequence,
  }
}

export function moveSkillSourceToTarget(
  combatants: readonly CombatantState[],
  source: CombatantState | null,
  target: CombatantState,
  battleConfig: BattleConfig,
): readonly CombatantState[] {
  if (!source?.isAlive || !target.isAlive) {
    return combatants
  }

  const direction = target.positionX < source.positionX
    ? -1
    : 1
  const positionX =
    target.positionX
    - direction * (source.unitWidth + target.unitWidth) / 2
  const moved = combatants.map((combatant) =>
    combatant.instanceId === source.instanceId
      ? {
          ...combatant,
          facing: direction < 0
            ? 'left' as const
            : 'right' as const,
          positionX: Math.min(
            battleConfig.battlefieldMaximumX
              - combatant.unitWidth / 2,
            Math.max(
              battleConfig.battlefieldMinimumX
                + combatant.unitWidth / 2,
              positionX,
            ),
          ),
        }
      : combatant
  )

  return separateTeamCombatants(
    moved,
    source.teamId,
    battleConfig,
  )
}
