import {
  ACTIVE_SKILL_DEFINITIONS,
} from '../../configs/combat/activeSkills.ts'
import type {
  ActiveSkillBranch,
} from '../../configs/combat/activeSkills.ts'
import {
  PASSIVE_ABILITY_DEFINITIONS,
} from '../../configs/combat/passiveAbilities.ts'
import type {
  SkillProgress,
} from '../../service/character/characterTypes.ts'
import {
  resolveActiveSkillConfig,
} from '../../service/combat/skills/resolveActiveSkillConfig.ts'
import {
  resolvePassiveAbilityConfig,
} from '../../service/combat/passives/resolvePassiveAbilityConfig.ts'
import {
  formatActiveSkill,
  formatActiveSkillLevelChange,
  formatPassiveAbility,
  formatPassiveAbilityLevelChange,
} from '../character/characterDisplayText.ts'

export interface FusionSkillPresentation {
  readonly abilityId: string
  readonly currentBranch: ActiveSkillBranch | null
  readonly displayName: string
  readonly level: number
  readonly description: string
  readonly nextLevelDescription: string | null
  readonly requiresBranchChoice: boolean
  readonly type: 'active' | 'passive'
}

function getActiveDescription(
  abilityId: string,
  level: number,
  branch: ActiveSkillBranch | null,
): string {
  const resolvableLevel =
    level >= 5 && branch === null ? 4 : level

  return formatActiveSkill(resolveActiveSkillConfig({
    branch: resolvableLevel >= 5 ? branch : null,
    level: resolvableLevel,
    skillId: abilityId,
  }))
}

export function getFusionSkillPresentation({
  abilityId,
  activeBranch,
  progress,
  type,
}: {
  readonly abilityId: string
  readonly activeBranch?: ActiveSkillBranch | null
  readonly progress: SkillProgress
  readonly type: 'active' | 'passive'
}): FusionSkillPresentation {
  if (type === 'passive') {
    const definition = PASSIVE_ABILITY_DEFINITIONS.find(
      ({ id }) => id === abilityId,
    )

    if (!definition) {
      throw new Error(
        `Cannot render fusion skill: passive ability "${abilityId}" was not found`,
      )
    }

    return {
      abilityId,
      currentBranch: null,
      displayName: definition.displayName,
      level: progress.level,
      description: formatPassiveAbility(
        resolvePassiveAbilityConfig({
          level: progress.level,
          passiveAbilityId: abilityId,
        }),
      ),
      nextLevelDescription: progress.level >= 5
        ? null
        : formatPassiveAbilityLevelChange(
            resolvePassiveAbilityConfig({
              level: progress.level,
              passiveAbilityId: abilityId,
            }),
            resolvePassiveAbilityConfig({
              level: progress.level + 1,
              passiveAbilityId: abilityId,
            }),
          ),
      requiresBranchChoice: false,
      type,
    }
  }

  const definition = ACTIVE_SKILL_DEFINITIONS.find(
    ({ id }) => id === abilityId,
  )

  if (!definition) {
    throw new Error(
      `Cannot render fusion skill: active skill "${abilityId}" was not found`,
    )
  }

  const branch = activeBranch ?? null
  const requiresBranchChoice =
    progress.level >= 5 && branch === null
  const nextLevelDescription = progress.level >= 8
    ? null
    : progress.level === 4 || requiresBranchChoice
      ? 'Lv5 將先選擇 A／B／C 分支，再顯示該路線效果。'
      : formatActiveSkillLevelChange(
          resolveActiveSkillConfig({
            branch: progress.level >= 5 ? branch : null,
            level: progress.level,
            skillId: abilityId,
          }),
          resolveActiveSkillConfig({
            branch:
              progress.level + 1 >= 5 ? branch : null,
            level: progress.level + 1,
            skillId: abilityId,
          }),
        )

  return {
    abilityId,
    currentBranch: branch,
    displayName: definition.displayName,
    level: progress.level,
    description: requiresBranchChoice
      ? `${getActiveDescription(abilityId, progress.level, branch)}（Lv5 效果待選分支）`
      : getActiveDescription(abilityId, progress.level, branch),
    nextLevelDescription,
    requiresBranchChoice,
    type,
  }
}
