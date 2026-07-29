import type {
  RandomSource,
} from '../character/characterTypes.ts'

function getRandomIndex(
  length: number,
  randomSource: RandomSource,
): number {
  const value = Math.min(
    Math.max(randomSource(), 0),
    0.999999999999,
  )

  return Math.floor(value * length)
}

export function selectOne<T>(
  values: readonly T[],
  randomSource: RandomSource,
  context: string,
): T {
  if (values.length === 0) {
    throw new Error(`${context} has no legal candidates`)
  }

  const selected =
    values[getRandomIndex(values.length, randomSource)]

  if (selected === undefined) {
    throw new Error(`${context} failed to select a candidate`)
  }

  return selected
}

export function selectWithoutReplacement<T>(
  values: readonly T[],
  count: number,
  randomSource: RandomSource,
  context: string,
): readonly T[] {
  const remaining = [...values]
  const selected: T[] = []

  if (remaining.length < count) {
    throw new Error(
      `${context} needs ${count} candidates but only has ${remaining.length}`,
    )
  }

  while (selected.length < count) {
    const index = getRandomIndex(
      remaining.length,
      randomSource,
    )
    const [value] = remaining.splice(index, 1)

    if (value === undefined) {
      throw new Error(
        `${context} failed to select candidate ${selected.length}`,
      )
    }

    selected.push(value)
  }

  return selected
}
