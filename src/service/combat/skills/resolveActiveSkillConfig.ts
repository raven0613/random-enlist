import type {
  ActiveSkillBranch,
  ActiveSkillDefinition,
  ResolvedActiveSkillConfig,
} from '../../../configs/combat/activeSkills.ts'
import {
  applyActiveSkillUpgrade,
} from './applyActiveSkillUpgrade.ts'
import {
  VALIDATED_ACTIVE_SKILL_DEFINITIONS,
} from './validatedActiveSkillDefinitions.ts'

interface ResolveActiveSkillConfigOptions {
  readonly branch: ActiveSkillBranch | null
  readonly definitions?: readonly ActiveSkillDefinition[]
  readonly level: number
  readonly skillId: string
}

function validateLevelAndBranch(
  skillId: string,
  level: number,
  branch: ActiveSkillBranch | null,
): void {
  if (!Number.isInteger(level) || level < 1 || level > 8) {
    throw new Error(
      `Cannot resolve active skill ${skillId}: level ${level} is outside 1 through 8`,
    )
  }

  if (level < 5 && branch !== null) {
    throw new Error(
      `Cannot resolve active skill ${skillId} at level ${level}: branch must be null before level 5`,
    )
  }

  if (level >= 5 && branch === null) {
    throw new Error(
      `Cannot resolve active skill ${skillId} at level ${level}: branch is required from level 5`,
    )
  }
}

export function resolveActiveSkillConfig({
  branch,
  definitions = VALIDATED_ACTIVE_SKILL_DEFINITIONS,
  level,
  skillId,
}: ResolveActiveSkillConfigOptions): ResolvedActiveSkillConfig {
  validateLevelAndBranch(skillId, level, branch)

  const definition = definitions.find(
    ({ id }) => id === skillId,
  )

  if (!definition) {
    throw new Error(
      `Cannot resolve active skill ${skillId}: definition was not found`,
    )
  }

  let resolvedBase = definition.base

  for (const fixedLevel of [2, 3, 4] as const) {
    if (fixedLevel > level) {
      break
    }

    resolvedBase = applyActiveSkillUpgrade(
      resolvedBase,
      definition.fixedUpgrades[`level${fixedLevel}`],
      `Active skill ${skillId} level${fixedLevel}`,
    )
  }

  if (branch !== null) {
    const branchDefinition = definition.branches[branch]

    for (const branchLevel of [5, 6, 7, 8] as const) {
      if (branchLevel > level) {
        break
      }

      resolvedBase = applyActiveSkillUpgrade(
        resolvedBase,
        branchDefinition[`level${branchLevel}`],
        `Active skill ${skillId} branch ${branch} level${branchLevel}`,
      )
    }
  }

  return {
    id: definition.id,
    displayName: definition.displayName,
    iconId: definition.iconId,
    level,
    branch,
    cooldownSeconds: resolvedBase.cooldownSeconds,
    castSeconds: resolvedBase.castSeconds,
    conditionalCast: resolvedBase.conditionalCast,
    cooldownStatusModifier: resolvedBase.cooldownStatusModifier,
    targeting: resolvedBase.targeting,
    controlAccumulation: resolvedBase.controlAccumulation,
    delivery: resolvedBase.delivery,
    effects: [...resolvedBase.effects],
  }
}
