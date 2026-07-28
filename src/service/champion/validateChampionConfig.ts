import type {
  ChampionConfig,
} from '../../configs/champion/championConfig.ts'
import type {
  CharacterRaritySystemConfig,
} from '../../configs/character/characterRarities.ts'
import type {
  CharacterStatConfigs,
} from '../../configs/character/characterStats.ts'
import type {
  FormationConfig,
} from '../../configs/combat/formationConfig.ts'
import type {
  FusionConfig,
} from '../../configs/fusion/fusionConfig.ts'
import {
  calculateCharacterStatInvestment,
} from '../character/stats/characterStatAllocation.ts'
import {
  createDefaultChampionSnapshot,
} from './championBattle.ts'

interface ValidateChampionConfigInput {
  readonly activeSkillIds: ReadonlySet<string>
  readonly championConfig: ChampionConfig
  readonly formationConfig: FormationConfig
  readonly fusionConfig: FusionConfig
  readonly passiveAbilityIds: ReadonlySet<string>
  readonly raritySystem: CharacterRaritySystemConfig
  readonly statConfigs: CharacterStatConfigs
}

export function validateChampionConfig({
  activeSkillIds,
  championConfig,
  formationConfig,
  fusionConfig,
  passiveAbilityIds,
  raritySystem,
  statConfigs,
}: ValidateChampionConfigInput): void {
  if (
    !Number.isSafeInteger(championConfig.rulesVersion)
    || championConfig.rulesVersion <= 0
  ) {
    throw new Error(
      'Invalid champion config: rulesVersion must be a positive safe integer',
    )
  }

  if (championConfig.seedVersion.trim().length === 0) {
    throw new Error(
      'Invalid champion config: seedVersion cannot be empty',
    )
  }

  if (
    championConfig.standardQualityIndex
    !== raritySystem.standardQualityIndex
  ) {
    throw new Error(
      'Invalid champion config: standard quality must match character rarity standard',
    )
  }

  const champion =
    createDefaultChampionSnapshot(championConfig)

  if (
    champion.members.length
    !== formationConfig.maxPlayerFormationSize
  ) {
    throw new Error(
      `Invalid champion config: default champion requires ${formationConfig.maxPlayerFormationSize} members`,
    )
  }

  const memberIds = new Set<string>()

  for (const member of champion.members) {
    if (memberIds.has(member.id)) {
      throw new Error(
        `Invalid champion config: duplicate member ${member.id}`,
      )
    }

    memberIds.add(member.id)

    if (
      member.formationPositionX < formationConfig.minimumPositionX
      || member.formationPositionX
        > formationConfig.maximumPositionX
    ) {
      throw new Error(
        `Invalid champion config: member ${member.id} position is out of range`,
      )
    }

    if (!activeSkillIds.has(member.activeSkillId)) {
      throw new Error(
        `Invalid champion config: member ${member.id} has unknown active skill ${member.activeSkillId}`,
      )
    }

    if (!passiveAbilityIds.has(member.passiveAbilityId)) {
      throw new Error(
        `Invalid champion config: member ${member.id} has unknown passive ability ${member.passiveAbilityId}`,
      )
    }

    if (
      member.activeSkillLevel < 1
      || member.activeSkillLevel
        > fusionConfig.activeSkillProgression.maximumLevel
      || (
        member.activeSkillLevel >= 5
        && member.activeSkillBranch === null
      )
    ) {
      throw new Error(
        `Invalid champion config: member ${member.id} active skill progression is invalid`,
      )
    }

    if (
      member.passiveAbilityLevel < 1
      || member.passiveAbilityLevel
        > fusionConfig.passiveAbilityProgression.maximumLevel
    ) {
      throw new Error(
        `Invalid champion config: member ${member.id} passive level is invalid`,
      )
    }

    const investment = calculateCharacterStatInvestment(
      member.stats,
      statConfigs,
    )

    if (investment.total !== raritySystem.standardStatBudget) {
      throw new Error(
        `Invalid champion config: member ${member.id} uses budget ${investment.total} instead of ${raritySystem.standardStatBudget}`,
      )
    }
  }
}
