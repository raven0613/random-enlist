import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import type {
  BattleTeamId,
} from './combatTypes.ts'

export function mapFormationPositionToBattlefield(
  positionX: number,
  teamId: BattleTeamId,
  battleConfig: BattleConfig,
): number {
  if (teamId === 'player') {
    const deploymentWidth =
      battleConfig.playerDeploymentMaximumX
      - battleConfig.playerDeploymentMinimumX

    return battleConfig.playerDeploymentMinimumX
      + deploymentWidth * positionX
  }

  const deploymentWidth =
    battleConfig.enemyDeploymentMaximumX
    - battleConfig.enemyDeploymentMinimumX

  return battleConfig.enemyDeploymentMaximumX
    - deploymentWidth * positionX
}

function mapRatioWithinPhysicalBounds(
  positionRatio: number,
  unitWidth: number,
  minimumX: number,
  maximumX: number,
): number {
  const halfUnitWidth = unitWidth / 2
  const minimumCenterX = minimumX + halfUnitWidth
  const maximumCenterX = maximumX - halfUnitWidth

  if (maximumCenterX < minimumCenterX) {
    throw new Error(
      `Unit width ${unitWidth} does not fit within `
      + `deployment bounds ${minimumX}-${maximumX}`,
    )
  }

  return minimumCenterX
    + (maximumCenterX - minimumCenterX) * positionRatio
}

export function mapDefensePlayerPositionToBattlefield(
  positionRatio: number,
  unitWidth: number,
  battleConfig: BattleConfig,
): number {
  return mapRatioWithinPhysicalBounds(
    positionRatio,
    unitWidth,
    battleConfig.defensePlayerDeploymentMinimumX,
    battleConfig.defensePlayerDeploymentMaximumX,
  )
}

export function mapDefenseEnemyPositionToBattlefield(
  positionRatio: number,
  unitWidth: number,
  battleConfig: BattleConfig,
): number {
  const halfUnitWidth = unitWidth / 2
  const reinforcementWidth =
    battleConfig.defenseReinforcementMaximumX
    - battleConfig.defenseReinforcementMinimumX
  const minimumCenterX = Math.max(
    battleConfig.defenseReinforcementMinimumX
      + (
        unitWidth <= reinforcementWidth
          ? halfUnitWidth
          : 0
      ),
    battleConfig.battlefieldMinimumX + halfUnitWidth,
  )
  const maximumCenterX = Math.min(
    battleConfig.defenseReinforcementMaximumX,
    battleConfig.battlefieldMaximumX - halfUnitWidth,
  )

  if (maximumCenterX < minimumCenterX) {
    throw new Error(
      `Unit width ${unitWidth} cannot spawn with its center `
      + 'inside the defense reinforcement region',
    )
  }

  return minimumCenterX
    + (maximumCenterX - minimumCenterX) * positionRatio
}
