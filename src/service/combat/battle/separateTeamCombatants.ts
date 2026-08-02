import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import type {
  BattleTeamId,
} from './combatTypes.ts'

interface SpatialCombatant {
  readonly instanceId: string
  readonly teamId: BattleTeamId
  readonly positionX: number
  readonly unitWidth: number
  readonly movementMinimumX?: number
  readonly movementMaximumX?: number
  readonly isAlive?: boolean
}

interface SeparationBlock {
  readonly startIndex: number
  readonly endIndex: number
  readonly averagePosition: number
}

const NO_COMBATANT_IDS: ReadonlySet<string> = new Set()

export interface ForcedDisplacement {
  readonly combatantId: string
  readonly distance: number
}

function clampPosition(
  positionX: number,
  combatant: SpatialCombatant,
  battleConfig: BattleConfig,
): number {
  const minimum =
    (combatant.movementMinimumX
      ?? battleConfig.battlefieldMinimumX)
    + combatant.unitWidth / 2
  const maximum =
    (combatant.movementMaximumX
      ?? battleConfig.battlefieldMaximumX)
    - combatant.unitWidth / 2

  return Math.min(maximum, Math.max(minimum, positionX))
}

function getRequiredDistance(
  first: SpatialCombatant,
  second: SpatialCombatant,
  battleConfig: BattleConfig,
): number {
  return (
    (first.unitWidth + second.unitWidth) / 2
  ) * (1 - battleConfig.allowedSameTeamOverlapRatio)
}

function getDeferredSeparationIds(
  team: readonly SpatialCombatant[],
  autonomouslyMovedCombatantIds: ReadonlySet<string>,
  battleConfig: BattleConfig,
): ReadonlySet<string> {
  const deferredIds = new Set<string>()
  let groupStartIndex = 0

  const deferMovingGroup = (endIndex: number): void => {
    const group = team.slice(groupStartIndex, endIndex + 1)

    if (
      !group.some(({ instanceId }) =>
        autonomouslyMovedCombatantIds.has(instanceId)
      )
    ) {
      return
    }

    for (const combatant of group) {
      deferredIds.add(combatant.instanceId)
    }
  }

  for (let index = 1; index < team.length; index += 1) {
    const left = team[index - 1]
    const right = team[index]

    if (
      !left
      || !right
      || right.positionX - left.positionX
        < getRequiredDistance(left, right, battleConfig)
    ) {
      continue
    }

    deferMovingGroup(index - 1)
    groupStartIndex = index
  }

  if (team.length > 0) {
    deferMovingGroup(team.length - 1)
  }

  return deferredIds
}

function getSeparableGroups<Combatant extends SpatialCombatant>(
  team: readonly Combatant[],
  deferredIds: ReadonlySet<string>,
): readonly (readonly Combatant[])[] {
  const groups: Combatant[][] = []
  let currentGroup: Combatant[] = []

  for (const combatant of team) {
    if (deferredIds.has(combatant.instanceId)) {
      if (currentGroup.length > 0) {
        groups.push(currentGroup)
        currentGroup = []
      }

      continue
    }

    currentGroup.push(combatant)
  }

  if (currentGroup.length > 0) {
    groups.push(currentGroup)
  }

  return groups
}

function separateCombatantGroup(
  team: readonly SpatialCombatant[],
  positionsById: Map<string, number>,
  battleConfig: BattleConfig,
): void {
  const requiredOffsets: number[] = [0]

  for (let index = 1; index < team.length; index += 1) {
    const left = team[index - 1]
    const right = team[index]
    const previousOffset = requiredOffsets[index - 1]

    if (!left || !right || previousOffset === undefined) {
      continue
    }

    requiredOffsets.push(
      previousOffset
        + getRequiredDistance(left, right, battleConfig),
    )
  }

  const separationBlocks: SeparationBlock[] = []

  team.forEach((combatant, index) => {
    const requiredOffset = requiredOffsets[index] ?? 0

    separationBlocks.push({
      startIndex: index,
      endIndex: index,
      averagePosition: combatant.positionX - requiredOffset,
    })

    while (separationBlocks.length >= 2) {
      const rightBlock = separationBlocks.at(-1)
      const leftBlock = separationBlocks.at(-2)

      if (
        !leftBlock
        || !rightBlock
        || leftBlock.averagePosition <= rightBlock.averagePosition
      ) {
        break
      }

      const leftCount =
        leftBlock.endIndex - leftBlock.startIndex + 1
      const rightCount =
        rightBlock.endIndex - rightBlock.startIndex + 1

      separationBlocks.splice(
        -2,
        2,
        {
          startIndex: leftBlock.startIndex,
          endIndex: rightBlock.endIndex,
          averagePosition: (
            leftBlock.averagePosition * leftCount
            + rightBlock.averagePosition * rightCount
          ) / (leftCount + rightCount),
        },
      )
    }
  })

  for (const block of separationBlocks) {
    const blockMembers = team.slice(
      block.startIndex,
      block.endIndex + 1,
    )
    const minimumBlockPosition = Math.max(
      ...blockMembers.map((combatant, blockIndex) => {
        const teamIndex = block.startIndex + blockIndex

        return battleConfig.battlefieldMinimumX
          + combatant.unitWidth / 2
          - (requiredOffsets[teamIndex] ?? 0)
      }),
    )
    const maximumBlockPosition = Math.min(
      ...blockMembers.map((combatant, blockIndex) => {
        const teamIndex = block.startIndex + blockIndex

        return battleConfig.battlefieldMaximumX
          - combatant.unitWidth / 2
          - (requiredOffsets[teamIndex] ?? 0)
      }),
    )
    const blockPosition = Math.min(
      maximumBlockPosition,
      Math.max(minimumBlockPosition, block.averagePosition),
    )

    blockMembers.forEach((combatant, blockIndex) => {
      const teamIndex = block.startIndex + blockIndex

      positionsById.set(
        combatant.instanceId,
        blockPosition + (requiredOffsets[teamIndex] ?? 0),
      )
    })
  }
}

export function applyForcedDisplacements<
  Combatant extends SpatialCombatant,
>(
  combatants: readonly Combatant[],
  displacements: readonly ForcedDisplacement[],
  battleConfig: BattleConfig,
): readonly Combatant[] {
  const displacementById = new Map(
    displacements.map(
      ({ combatantId, distance }) => [combatantId, distance],
    ),
  )

  return combatants.map((combatant) => {
    const distance = displacementById.get(combatant.instanceId)

    if (distance === undefined || distance === 0) {
      return combatant
    }

    return {
      ...combatant,
      positionX: clampPosition(
        combatant.positionX + distance,
        combatant,
        battleConfig,
      ),
    }
  })
}

export function separateTeamCombatants<
  Combatant extends SpatialCombatant,
>(
  combatants: readonly Combatant[],
  teamId: BattleTeamId,
  battleConfig: BattleConfig,
  autonomouslyMovedCombatantIds: ReadonlySet<string> =
    NO_COMBATANT_IDS,
): readonly Combatant[] {
  const positionsById = new Map(
    combatants.map(
      (combatant) => [combatant.instanceId, combatant.positionX],
    ),
  )
  const team = combatants
    .filter(
      (combatant) =>
        combatant.teamId === teamId
        && combatant.isAlive !== false,
    )
    .sort(
      (first, second) =>
        first.positionX - second.positionX
        || first.instanceId.localeCompare(second.instanceId),
    )

  const deferredIds = getDeferredSeparationIds(
    team,
    autonomouslyMovedCombatantIds,
    battleConfig,
  )
  const separableGroups = getSeparableGroups(team, deferredIds)

  for (const group of separableGroups) {
    separateCombatantGroup(group, positionsById, battleConfig)
  }

  return combatants.map((combatant) => {
    const positionX = positionsById.get(combatant.instanceId)

    return positionX === undefined || positionX === combatant.positionX
      ? combatant
      : {
          ...combatant,
          positionX,
        }
  })
}
