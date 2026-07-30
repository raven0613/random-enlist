import {
  ACTIVE_SKILL_DEFINITIONS,
} from '../../configs/combat/activeSkills.ts'
import type {
  ActiveSkillBranch,
} from '../../configs/combat/activeSkills.ts'
import {
  PASSIVE_ABILITY_DEFINITIONS,
} from '../../configs/combat/passiveAbilities.ts'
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
} from './characterDisplayText.ts'

export interface AbilityGrowthLevel {
  readonly level: number
  readonly description: string
  readonly changeDescription: string
}

export interface ActiveAbilityGrowthBranch {
  readonly branch: ActiveSkillBranch
  readonly displayName: string
  readonly finalDescription: string
  readonly levels: readonly AbilityGrowthLevel[]
}

export interface ActiveAbilityGrowth {
  readonly kind: 'active_skill'
  readonly commonLevels: readonly AbilityGrowthLevel[]
  readonly branches: readonly ActiveAbilityGrowthBranch[]
}

export interface PassiveAbilityGrowth {
  readonly kind: 'passive_ability'
  readonly levels: readonly AbilityGrowthLevel[]
}

export type CharacterAbilityGrowth =
  | ActiveAbilityGrowth
  | PassiveAbilityGrowth

const ACTIVE_SKILL_BRANCHES = ['A', 'B', 'C'] as const

function requireActiveSkillDefinition(skillId: string) {
  const definition = ACTIVE_SKILL_DEFINITIONS.find(
    ({ id }) => id === skillId,
  )

  if (!definition) {
    throw new Error(
      `Cannot render active skill growth: skill "${skillId}" was not found`,
    )
  }

  return definition
}

function requirePassiveAbilityDefinition(skillId: string) {
  const definition = PASSIVE_ABILITY_DEFINITIONS.find(
    ({ id }) => id === skillId,
  )

  if (!definition) {
    throw new Error(
      `Cannot render passive ability growth: ability "${skillId}" was not found`,
    )
  }

  return definition
}

export function getCharacterAbilityGrowth(
  request: {
    readonly kind: 'active_skill'
    readonly skillId: string
  },
): ActiveAbilityGrowth
export function getCharacterAbilityGrowth(
  request: {
    readonly kind: 'passive_ability'
    readonly skillId: string
  },
): PassiveAbilityGrowth
export function getCharacterAbilityGrowth(
  request:
    | {
        readonly kind: 'active_skill'
        readonly skillId: string
      }
    | {
        readonly kind: 'passive_ability'
        readonly skillId: string
      },
): CharacterAbilityGrowth {
  if (request.kind === 'passive_ability') {
    const definition = requirePassiveAbilityDefinition(
      request.skillId,
    )

    return {
      kind: 'passive_ability',
      levels: [1, 2, 3, 4, 5].map((level) => {
        const resolved = resolvePassiveAbilityConfig({
          level,
          passiveAbilityId: definition.id,
        })

        return {
          level,
          description: formatPassiveAbility(resolved),
          changeDescription: level === 1
            ? formatPassiveAbility(resolved)
            : formatPassiveAbilityLevelChange(
                resolvePassiveAbilityConfig({
                  level: level - 1,
                  passiveAbilityId: definition.id,
                }),
                resolved,
              ),
        }
      }),
    }
  }

  const definition = requireActiveSkillDefinition(request.skillId)

  return {
    kind: 'active_skill',
    commonLevels: [1, 2, 3, 4].map((level) => {
      const resolved = resolveActiveSkillConfig({
        branch: null,
        level,
        skillId: definition.id,
      })

      return {
        level,
        description: formatActiveSkill(resolved),
        changeDescription: level === 1
          ? formatActiveSkill(resolved)
          : formatActiveSkillLevelChange(
              resolveActiveSkillConfig({
                branch: null,
                level: level - 1,
                skillId: definition.id,
              }),
              resolved,
            ),
      }
    }),
    branches: ACTIVE_SKILL_BRANCHES.map((branch) => ({
      branch,
      displayName:
        definition.branches[branch].presentation.displayName,
      finalDescription:
        definition.branches[branch].presentation.finalDescription,
      levels: [5, 6, 7, 8].map((level) => {
        const resolved = resolveActiveSkillConfig({
          branch,
          level,
          skillId: definition.id,
        })

        return {
          level,
          description: formatActiveSkill(resolved),
          changeDescription: formatActiveSkillLevelChange(
            resolveActiveSkillConfig({
              branch: level === 5 ? null : branch,
              level: level - 1,
              skillId: definition.id,
            }),
            resolved,
          ),
        }
      }),
    })),
  }
}
