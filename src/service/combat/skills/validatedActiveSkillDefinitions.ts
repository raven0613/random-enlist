import {
  ACTIVE_SKILL_DEFINITIONS,
} from '../../../configs/combat/activeSkills.ts'
import {
  validateActiveSkillDefinitions,
} from './validateActiveSkillDefinitions.ts'

validateActiveSkillDefinitions(ACTIVE_SKILL_DEFINITIONS)

export const VALIDATED_ACTIVE_SKILL_DEFINITIONS =
  ACTIVE_SKILL_DEFINITIONS
