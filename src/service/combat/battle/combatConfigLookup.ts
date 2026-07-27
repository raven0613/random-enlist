import type {
  ResolvedActiveSkillConfig,
} from '../../../configs/combat/activeSkills.ts'
import {
  BASIC_ATTACKS,
} from '../../../configs/combat/basicAttacks.ts'
import type {
  BasicAttackConfig,
} from '../../../configs/combat/basicAttacks.ts'
import type {
  CombatantState,
} from './combatTypes.ts'

export function getActiveSkillConfig(
  combatant: CombatantState,
): ResolvedActiveSkillConfig {
  return combatant.resolvedActiveSkill
}

export function getBasicAttackConfig(
  combatant: CombatantState,
): BasicAttackConfig {
  const basicAttack = BASIC_ATTACKS.find(
    ({ id }) => id === combatant.basicAttackId,
  )

  if (!basicAttack) {
    throw new Error(
      `Combatant ${combatant.instanceId} references unknown basic attack ${combatant.basicAttackId}`,
    )
  }

  return basicAttack
}
