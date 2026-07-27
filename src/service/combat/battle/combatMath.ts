import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import type {
  BasicAttackConfig,
} from '../../../configs/combat/basicAttacks.ts'
import type {
  CombatantState,
} from './combatTypes.ts'
import {
  getStatusAttributeMultiplier,
} from '../statuses/statusQueries.ts'

export function getDistanceBetweenCombatantEdges(
  first: Pick<CombatantState, 'positionX' | 'unitWidth'>,
  second: Pick<CombatantState, 'positionX' | 'unitWidth'>,
): number {
  return Math.max(
    0,
    Math.abs(second.positionX - first.positionX)
      - (first.unitWidth + second.unitWidth) / 2,
  )
}

export function getBasicAttackRange(
  attackConfig: BasicAttackConfig,
  battleConfig: BattleConfig,
): number {
  const battlefieldWidth =
    battleConfig.battlefieldMaximumX
    - battleConfig.battlefieldMinimumX

  return battlefieldWidth * attackConfig.rangeRatio
}

export function isTargetInBasicAttackRange(
  attacker: CombatantState,
  target: CombatantState,
  attackConfig: BasicAttackConfig,
  battleConfig: BattleConfig,
): boolean {
  const comparisonTolerance =
    Number.EPSILON
    * Math.max(
      1,
      Math.abs(attacker.positionX),
      Math.abs(target.positionX),
    )
    * 16

  return getDistanceBetweenCombatantEdges(attacker, target)
    <= getBasicAttackRange(attackConfig, battleConfig)
      + comparisonTolerance
}

function roundDamage(
  damage: number,
  rounding: BattleConfig['damageRounding'],
): number {
  switch (rounding) {
    case 'floor':
      return Math.floor(damage)
    case 'round':
      return Math.round(damage)
    case 'ceil':
      return Math.ceil(damage)
  }
}

export function calculateFinalDamage(
  rawDamage: number,
  target: CombatantState,
  battleConfig: BattleConfig,
): number {
  if (rawDamage <= 0) {
    return 0
  }

  const mitigation =
    target.stats.defense
      * getStatusAttributeMultiplier(
        target.statuses,
        'defense',
      )
    / (
      target.stats.defense
        * getStatusAttributeMultiplier(
          target.statuses,
          'defense',
        )
      + battleConfig.defenseScale
    )
  const mitigatedDamage = rawDamage * (1 - mitigation)

  return Math.max(
    battleConfig.minimumDamage,
    roundDamage(mitigatedDamage, battleConfig.damageRounding),
  )
}

export function calculateBasicAttackDamage(
  attacker: CombatantState,
  target: CombatantState,
  attackConfig: BasicAttackConfig,
  battleConfig: BattleConfig,
): number {
  return calculateFinalDamage(
    attacker.stats.attack * attackConfig.damageMultiplier,
    target,
    battleConfig,
  )
}
