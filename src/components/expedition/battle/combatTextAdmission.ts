import type {
  CombatFeedbackConfig,
} from '../../../configs/combat/combatFeedback.ts'
import type {
  BattleDamageEvent,
} from '../../../service/combat/battle/combatTypes.ts'

export interface CombatTextAdmissionEntry {
  readonly damage: number
  readonly elapsedSeconds: number
  readonly priority: number
  readonly slotIndex: number
  readonly sourceKey: string
  readonly targetId: string
}

export type CombatTextAdmissionDecision =
  | {
      readonly type: 'admit'
    }
  | {
      readonly type: 'drop'
    }
  | {
      readonly type: 'replace'
      readonly index: number
    }

function findWorstIndex(
  entries: readonly CombatTextAdmissionEntry[],
  candidateIndexes: readonly number[],
): number | null {
  return [...candidateIndexes].sort((firstIndex, secondIndex) => {
    const first = entries[firstIndex]
    const second = entries[secondIndex]

    if (!first || !second) {
      return first ? 1 : second ? -1 : 0
    }

    return first.priority - second.priority
      || first.damage - second.damage
      || firstIndex - secondIndex
  })[0] ?? null
}

export function findCombatTextMergeIndex(
  entries: readonly CombatTextAdmissionEntry[],
  targetId: string,
  sourceKey: string,
  isSustained: boolean,
  mergeWindowSeconds: number,
): number | null {
  if (!isSustained) {
    return null
  }

  const index = entries.findIndex(
    (entry) =>
      entry.targetId === targetId
      && entry.sourceKey === sourceKey
      && entry.elapsedSeconds <= mergeWindowSeconds,
  )

  return index < 0 ? null : index
}

export function getCombatTextSlotIndex(
  entries: readonly CombatTextAdmissionEntry[],
  targetId: string,
  maximumPerTarget: number,
): number {
  const usedSlots = new Set(
    entries
      .filter((entry) => entry.targetId === targetId)
      .map((entry) => entry.slotIndex),
  )

  for (
    let slotIndex = 0;
    slotIndex < maximumPerTarget;
    slotIndex += 1
  ) {
    if (!usedSlots.has(slotIndex)) {
      return slotIndex
    }
  }

  return 0
}

export function decideCombatTextAdmission(
  entries: readonly CombatTextAdmissionEntry[],
  event: BattleDamageEvent,
  config: CombatFeedbackConfig,
): CombatTextAdmissionDecision {
  const sameTargetIndexes = entries.flatMap(
    (entry, index) =>
      entry.targetId === event.targetId ? [index] : [],
  )
  const worstTargetIndex =
    sameTargetIndexes.length
      >= config.limits.maximumPerTarget
      ? findWorstIndex(entries, sameTargetIndexes)
      : null
  const worstGlobalIndex =
    entries.length >= config.limits.maximumGlobal
      ? findWorstIndex(
          entries,
          entries.map((_, index) => index),
        )
      : null
  const replacementIndex =
    worstTargetIndex ?? worstGlobalIndex

  if (replacementIndex === null) {
    return {
      type: 'admit',
    }
  }

  const replacement = entries[replacementIndex]

  if (!replacement) {
    return {
      type: 'drop',
    }
  }

  const incomingPriority =
    config.priorityByDamageKind[event.kind]
  const canReplace =
    incomingPriority > replacement.priority
    || (
      incomingPriority === replacement.priority
      && event.finalDamage >= replacement.damage
    )

  return canReplace
    ? {
        type: 'replace',
        index: replacementIndex,
      }
    : {
        type: 'drop',
      }
}
