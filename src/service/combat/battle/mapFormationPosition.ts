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
