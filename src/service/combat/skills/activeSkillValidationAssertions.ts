export function assertNonEmptyText(
  value: string,
  fieldName: string,
  context: string,
): void {
  if (value.trim().length === 0) {
    throw new Error(`${context} has empty ${fieldName}`)
  }
}

export function assertFiniteRange(
  value: number,
  fieldName: string,
  context: string,
  minimum: number,
  maximum = Number.POSITIVE_INFINITY,
): void {
  if (
    !Number.isFinite(value)
    || value < minimum
    || value > maximum
  ) {
    throw new Error(
      `${context} has invalid ${fieldName} ${value}`,
    )
  }
}
