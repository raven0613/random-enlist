import type {
  RandomSource,
} from './characterTypes.ts'

export function getCharacterRandomValue(
  randomSource: RandomSource,
  valueContext: string,
): number {
  const randomValue = randomSource()

  if (
    !Number.isFinite(randomValue)
    || randomValue < 0
    || randomValue >= 1
  ) {
    throw new Error(
      `Cannot generate character ${valueContext}: random source returned ${randomValue}; expected a finite number from 0 (inclusive) to 1 (exclusive)`,
    )
  }

  return randomValue
}

export function selectWeightedCharacterItem<Item>(
  items: readonly Item[],
  getWeight: (item: Item) => number,
  randomSource: RandomSource,
  itemContext: string,
): Item {
  if (items.length === 0) {
    throw new Error(`Cannot generate character: ${itemContext} pool is empty`)
  }

  const itemWeights = items.map(getWeight)

  for (const itemWeight of itemWeights) {
    if (!Number.isFinite(itemWeight) || itemWeight <= 0) {
      throw new Error(
        `Cannot generate character ${itemContext}: item weight must be finite and positive`,
      )
    }
  }

  const totalWeight = itemWeights.reduce(
    (total, itemWeight) => total + itemWeight,
    0,
  )

  if (!Number.isFinite(totalWeight)) {
    throw new Error(
      `Cannot generate character ${itemContext}: total weight must be finite`,
    )
  }

  let selectedWeight =
    getCharacterRandomValue(randomSource, itemContext) * totalWeight

  for (const [itemIndex, item] of items.entries()) {
    const itemWeight = itemWeights[itemIndex]

    if (itemWeight === undefined) {
      throw new Error(
        `Cannot generate character ${itemContext}: item weight was not found`,
      )
    }

    if (selectedWeight < itemWeight) {
      return item
    }

    selectedWeight -= itemWeight
  }

  const lastItem = items.at(-1)

  if (lastItem === undefined) {
    throw new Error(
      `Cannot generate character: ${itemContext} pool is empty`,
    )
  }

  return lastItem
}
