import {
  ACTIVE_SKILLS,
} from '../../configs/combat/activeSkills.ts'
import {
  BASIC_ATTACKS,
} from '../../configs/combat/basicAttacks.ts'
import {
  PASSIVE_ABILITIES,
} from '../../configs/combat/passiveAbilities.ts'
import type {
  CharacterData,
} from '../../service/character/characterTypes.ts'
import {
  formatActiveSkill,
  formatBasicAttack,
  formatPassiveAbility,
} from './characterDisplayText.ts'

type CharacterAbilitySource = Pick<
  CharacterData,
  'activeSkillId' | 'basicAttackId' | 'passiveAbilityId'
>

export interface CharacterAbilityDetail {
  readonly kind:
    | 'basic_attack'
    | 'active_skill'
    | 'passive_ability'
  readonly label: string
  readonly iconText: string
  readonly displayName: string
  readonly description: string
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

export function getCharacterAbilityDetails({
  activeSkillId,
  basicAttackId,
  passiveAbilityId,
}: CharacterAbilitySource): readonly CharacterAbilityDetail[] {
  const basicAttack = findRequiredConfig(
    BASIC_ATTACKS,
    basicAttackId,
    'basic attack',
  )
  const activeSkill = findRequiredConfig(
    ACTIVE_SKILLS,
    activeSkillId,
    'active skill',
  )
  const passiveAbility = findRequiredConfig(
    PASSIVE_ABILITIES,
    passiveAbilityId,
    'passive ability',
  )

  return [
    {
      kind: 'basic_attack',
      label: '普通攻擊',
      iconText: '普',
      displayName: basicAttack.displayName,
      description: formatBasicAttack(basicAttack),
    },
    {
      kind: 'active_skill',
      label: `主動技能 · ${activeSkill.cooldownSeconds} 秒`,
      iconText: '主',
      displayName: activeSkill.displayName,
      description: formatActiveSkill(activeSkill),
    },
    {
      kind: 'passive_ability',
      label: '被動能力',
      iconText: '被',
      displayName: passiveAbility.displayName,
      description: formatPassiveAbility(passiveAbility),
    },
  ]
}
