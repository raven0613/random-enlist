import {
  ACTIVE_SKILL_DEFINITIONS,
} from '../../configs/combat/activeSkills.ts'
import {
  BASIC_ATTACKS,
} from '../../configs/combat/basicAttacks.ts'
import {
  PASSIVE_ABILITY_DEFINITIONS,
} from '../../configs/combat/passiveAbilities.ts'
import {
  FUSION_CONFIG,
} from '../../configs/fusion/fusionConfig.ts'
import type {
  SkillProgressionConfig,
} from '../../configs/fusion/fusionConfig.ts'
import type {
  CharacterData,
  ActiveSkillProgress,
  SkillProgress,
} from '../../service/character/characterTypes.ts'
import {
  ACTIVE_SKILL_BRANCH_UNLOCK_LEVEL,
  requiresActiveSkillBranch,
} from '../../service/character/activeSkillBranch.ts'
import {
  getExperienceRequiredForNextLevel,
} from '../../service/fusion/calculateSkillExperience.ts'
import {
  resolveActiveSkillConfig,
} from '../../service/combat/skills/resolveActiveSkillConfig.ts'
import {
  resolvePassiveAbilityConfig,
} from '../../service/combat/passives/resolvePassiveAbilityConfig.ts'
import {
  formatActiveSkill,
  formatBasicAttack,
  formatPassiveAbility,
} from './characterDisplayText.ts'

type CharacterAbilitySource = Pick<
  CharacterData,
  | 'activeSkillId'
  | 'activeSkillProgress'
  | 'basicAttackId'
  | 'passiveAbilityId'
  | 'passiveAbilityProgress'
>

interface CharacterAbilityDetailBase {
  readonly label: string
  readonly iconId: string
  readonly displayName: string
  readonly description: string
}

export type CharacterAbilityDetail =
  | CharacterAbilityDetailBase & {
      readonly kind: 'basic_attack'
      readonly level: null
      readonly progressText: null
    }
  | CharacterAbilityDetailBase & {
      readonly kind: 'active_skill' | 'passive_ability'
      readonly level: number
      readonly progressText: string
    }

interface IdentifiableConfig {
  readonly id: string
}

function findRequiredConfig<Config extends IdentifiableConfig>(
  configs: readonly Config[],
  configId: string,
  configName: string,
): Config {
  const config = configs.find(({ id }) => id === configId)

  if (!config) {
    throw new Error(
      `Cannot render character ability: ${configName} config "${configId}" was not found`,
    )
  }

  return config
}

function formatSkillProgress(
  progress: SkillProgress,
  progression: SkillProgressionConfig,
): string {
  const experienceRequiredForNextLevel =
    getExperienceRequiredForNextLevel(progress, progression)
  const levelText =
    `Lv.${progress.level}/${progression.maximumLevel}`

  if (experienceRequiredForNextLevel === null) {
    return `${levelText} · MAX`
  }

  return `${levelText} · ${progress.experience}/${experienceRequiredForNextLevel} EXP`
}

function formatActiveSkillProgress(
  progress: ActiveSkillProgress,
): string {
  const baseProgress = formatSkillProgress(
    progress,
    FUSION_CONFIG.activeSkillProgression,
  )

  if (requiresActiveSkillBranch(progress)) {
    return `${baseProgress} · 待選分支`
  }

  return progress.branch === null
    ? baseProgress
    : `${baseProgress} · 分支 ${progress.branch}`
}

export function getCharacterAbilityDetails({
  activeSkillId,
  activeSkillProgress,
  basicAttackId,
  passiveAbilityId,
  passiveAbilityProgress,
}: CharacterAbilitySource): readonly CharacterAbilityDetail[] {
  const basicAttack = findRequiredConfig(
    BASIC_ATTACKS,
    basicAttackId,
    'basic attack',
  )
  const activeSkillDefinition = findRequiredConfig(
    ACTIVE_SKILL_DEFINITIONS,
    activeSkillId,
    'active skill',
  )
  const activeSkill = resolveActiveSkillConfig({
    branch: activeSkillProgress.branch,
    level: requiresActiveSkillBranch(activeSkillProgress)
      ? ACTIVE_SKILL_BRANCH_UNLOCK_LEVEL - 1
      : activeSkillProgress.level,
    skillId: activeSkillDefinition.id,
  })
  const passiveAbility = findRequiredConfig(
    PASSIVE_ABILITY_DEFINITIONS,
    passiveAbilityId,
    'passive ability',
  )
  const resolvedPassiveAbility =
    resolvePassiveAbilityConfig({
      level: passiveAbilityProgress.level,
      passiveAbilityId: passiveAbility.id,
    })

  return [
    {
      kind: 'basic_attack',
      label: '普通攻擊',
      iconId: basicAttack.iconId,
      displayName: basicAttack.displayName,
      description: formatBasicAttack(basicAttack),
      level: null,
      progressText: null,
    },
    {
      kind: 'active_skill',
      label: `主動技能 · ${activeSkill.cooldownSeconds} 秒`,
      iconId: activeSkill.iconId,
      displayName: activeSkill.displayName,
      description: formatActiveSkill(activeSkill),
      level: activeSkillProgress.level,
      progressText: formatActiveSkillProgress(
        activeSkillProgress,
      ),
    },
    {
      kind: 'passive_ability',
      label: '被動能力',
      iconId: passiveAbility.iconId,
      displayName: passiveAbility.displayName,
      description: formatPassiveAbility(
        resolvedPassiveAbility,
      ),
      level: passiveAbilityProgress.level,
      progressText: formatSkillProgress(
        passiveAbilityProgress,
        FUSION_CONFIG.passiveAbilityProgression,
      ),
    },
  ]
}
