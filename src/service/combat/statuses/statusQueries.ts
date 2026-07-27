import type {
  StatusAttribute,
} from '../../../configs/combat/statuses.ts'
import type {
  StatusInstance,
} from './statusTypes.ts'

export function getStatusStackCount(
  statuses: readonly StatusInstance[],
  statusId: string,
): number {
  return statuses
    .filter((status) => status.statusId === statusId)
    .reduce((total, status) => total + status.stacks, 0)
}

export function getStatusStacksById(
  statuses: readonly StatusInstance[],
): Readonly<Record<string, number>> {
  const stacksById: Record<string, number> = {}

  for (const status of statuses) {
    stacksById[status.statusId] =
      (stacksById[status.statusId] ?? 0) + status.stacks
  }

  return stacksById
}

export function hasControlStatus(
  statuses: readonly StatusInstance[],
  controlType?: 'stun' | 'sleep',
): boolean {
  return statuses.some(
    ({ payload }) =>
      payload.type === 'control'
      && (
        controlType === undefined
        || payload.controlType === controlType
      ),
  )
}

export function removeSleepAfterDamage(
  statuses: readonly StatusInstance[],
  finalDamage: number,
): readonly StatusInstance[] {
  if (finalDamage <= 0) {
    return statuses
  }

  return statuses.filter(
    ({ payload }) =>
      payload.type !== 'control'
      || payload.controlType !== 'sleep',
  )
}

function getStrongestRatio(
  ratios: readonly number[],
): number {
  return ratios.reduce(
    (strongest, ratio) =>
      Math.abs(ratio) > Math.abs(strongest)
        ? ratio
        : strongest,
    0,
  )
}

export function getStatusAttributeMultiplier(
  statuses: readonly StatusInstance[],
  attribute: StatusAttribute,
): number {
  const strongestStatusByGroup =
    new Map<string, StatusInstance>()

  for (const status of statuses) {
    if (
      status.stackingPolicy !== 'highest'
      || status.payload.type !== 'attribute_modifier'
      || status.payload.attribute !== attribute
    ) {
      continue
    }

    const current = strongestStatusByGroup.get(
      status.stackingGroup,
    )

    if (
      !current
      || current.payload.type !== 'attribute_modifier'
      || Math.abs(status.payload.ratio * status.stacks)
        > Math.abs(current.payload.ratio * current.stacks)
    ) {
      strongestStatusByGroup.set(
        status.stackingGroup,
        status,
      )
    }
  }

  const applicableStatuses = statuses.filter((status) => {
    if (
      status.payload.type !== 'attribute_modifier'
      || status.payload.attribute !== attribute
    ) {
      return false
    }

    return status.stackingPolicy !== 'highest'
      || strongestStatusByGroup.get(status.stackingGroup)
        ?.id === status.id
  })
  const layers = new Map<string, StatusInstance[]>()

  for (const status of applicableStatuses) {
    const payload = status.payload

    if (payload.type !== 'attribute_modifier') {
      continue
    }

    const layerStatuses = layers.get(payload.layer)

    if (layerStatuses) {
      layerStatuses.push(status)
    } else {
      layers.set(payload.layer, [status])
    }
  }

  let multiplier = 1

  for (const layerStatuses of layers.values()) {
    const additiveRatios: number[] = []
    const multiplicativeRatios: number[] = []
    const highestRatios: number[] = []

    for (const status of layerStatuses) {
      const payload = status.payload

      if (payload.type !== 'attribute_modifier') {
        continue
      }

      const ratio = payload.ratio * status.stacks

      switch (payload.operation) {
        case 'additive':
          additiveRatios.push(ratio)
          break
        case 'multiplicative':
          multiplicativeRatios.push(ratio)
          break
        case 'highest':
          highestRatios.push(ratio)
          break
      }
    }

    const additiveMultiplier =
      1 + additiveRatios.reduce((sum, ratio) => sum + ratio, 0)
    const multiplicativeMultiplier =
      multiplicativeRatios.reduce(
        (product, ratio) => product * (1 + ratio),
        1,
      )
    const highestMultiplier =
      1 + getStrongestRatio(highestRatios)

    multiplier *= additiveMultiplier
      * multiplicativeMultiplier
      * highestMultiplier
  }

  return Math.max(0, multiplier)
}
