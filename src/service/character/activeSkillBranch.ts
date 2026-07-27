import type {
  ActiveSkillProgress,
} from './characterTypes.ts'

export const ACTIVE_SKILL_BRANCH_UNLOCK_LEVEL = 5

export function requiresActiveSkillBranch(
  progress: ActiveSkillProgress,
): boolean {
  return progress.level >= ACTIVE_SKILL_BRANCH_UNLOCK_LEVEL
    && progress.branch === null
}
