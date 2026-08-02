export interface BattleConfig {
  readonly fixedStepSeconds: number
  readonly maximumAdvanceSecondsPerTick: number
  readonly battlefieldMinimumX: number
  readonly battlefieldMaximumX: number
  readonly playerDeploymentMinimumX: number
  readonly playerDeploymentMaximumX: number
  readonly enemyDeploymentMinimumX: number
  readonly enemyDeploymentMaximumX: number
  readonly defensePlayerDeploymentMinimumX: number
  readonly defensePlayerDeploymentMaximumX: number
  readonly defenseReinforcementMinimumX: number
  readonly defenseReinforcementMaximumX: number
  readonly defenseWaveEarlyArrivalDelaySeconds: number
  readonly defenseOutpostPositionX: number
  readonly defenseOutpostUnitWidth: number
  readonly defenseOutpostBaseDurability: number
  readonly defenseOutpostDamagePerAttack: number
  readonly defenseBaseNaturalInterceptCapacity: number
  readonly defaultPlayerUnitWidth: number
  readonly allowedSameTeamOverlapRatio: number
  readonly movementSpeedToWorldUnits: number
  readonly defenseScale: number
  readonly minimumDamage: number
  readonly damageRounding: 'floor' | 'round' | 'ceil'
  readonly minimumActionIntervalSeconds: number
  readonly controlRecoveryActionIntervalSeconds: number
  readonly settlementMaximumSeconds: number
  readonly maximumSkillEffectExecutionsPerStep: number
}

export const BATTLE_CONFIG = {
  fixedStepSeconds: 1 / 30,
  maximumAdvanceSecondsPerTick: 0.3,
  battlefieldMinimumX: 0,
  battlefieldMaximumX: 100,
  playerDeploymentMinimumX: 7,
  playerDeploymentMaximumX: 35,
  enemyDeploymentMinimumX: 65,
  enemyDeploymentMaximumX: 93,
  defensePlayerDeploymentMinimumX: 5,
  defensePlayerDeploymentMaximumX: 90,
  defenseReinforcementMinimumX: 90,
  defenseReinforcementMaximumX: 100,
  defenseWaveEarlyArrivalDelaySeconds: 2,
  defenseOutpostPositionX: 2.5,
  defenseOutpostUnitWidth: 5,
  defenseOutpostBaseDurability: 5,
  defenseOutpostDamagePerAttack: 1,
  defenseBaseNaturalInterceptCapacity: 2,
  defaultPlayerUnitWidth: 4,
  allowedSameTeamOverlapRatio: 0.5,
  movementSpeedToWorldUnits: 0.035,
  defenseScale: 30,
  minimumDamage: 1,
  damageRounding: 'round',
  minimumActionIntervalSeconds: 0.12,
  controlRecoveryActionIntervalSeconds: 0.18,
  settlementMaximumSeconds: 1.5,
  maximumSkillEffectExecutionsPerStep: 256,
} as const satisfies BattleConfig
