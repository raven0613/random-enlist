import {
  ACTIVE_SKILLS,
} from '../../../configs/combat/activeSkills.ts'
import type {
  ActiveSkillConfig,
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
): ActiveSkillConfig {
  const activeSkill = ACTIVE_SKILLS.find(
    ({ id }) => id === combatant.activeSkillId,
  )

  if (!activeSkill) {
    throw new Error(
      `Combatant ${combatant.instanceId} references unknown active skill ${combatant.activeSkillId}`,
    )
  }

  return activeSkill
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
