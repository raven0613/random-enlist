export type CombatantMovementCause =
  | 'autonomous'
  | 'dash'
  | 'knockback'
  | 'pull'
  | 'teleport'
  | 'swap'

export interface CombatantMovement {
  readonly combatantId: string
  readonly cause: CombatantMovementCause
  readonly fromPositionX: number
  readonly toPositionX: number
}

export function createCombatantMovement(
  combatantId: string,
  cause: CombatantMovementCause,
  fromPositionX: number,
  toPositionX: number,
): CombatantMovement | null {
  return Math.abs(toPositionX - fromPositionX) <= Number.EPSILON
    ? null
    : {
        combatantId,
        cause,
        fromPositionX,
        toPositionX,
      }
}

export function getCombatantMovementDistance(
  movement: CombatantMovement,
): number {
  return Math.abs(
    movement.toPositionX - movement.fromPositionX,
  )
}
