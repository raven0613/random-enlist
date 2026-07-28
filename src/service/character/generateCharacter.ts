import type {
  CharacterGenerationConfig,
} from '../../configs/character/characterGenerationConfig.ts'
import {
  selectWeightedCharacterItem,
} from './characterRandom.ts'
import {
  selectCharacterRarity,
} from './selectCharacterRarity.ts'
import {
  allocateCharacterStats,
} from './stats/characterStatAllocation.ts'
import {
  calculateRarityStatBudget,
} from './stats/calculateRarityStatBudget.ts'
import {
  validateCharacterRarityAndStatsConfig,
} from './stats/validateCharacterRarityAndStatsConfig.ts'
import type {
  CandidateCharacter,
  CharacterIdFactory,
  RandomSource,
} from './characterTypes.ts'

export interface GenerateCharacterOptions {
  readonly config: CharacterGenerationConfig
  readonly randomSource: RandomSource
  readonly characterIdFactory: CharacterIdFactory
}

function selectRandomItem<Item>(
  items: readonly Item[],
  randomSource: RandomSource,
  itemContext: string,
): Item {
  return selectWeightedCharacterItem(
    items,
    () => 1,
    randomSource,
    itemContext,
  )
}

export function generateCharacter({
  config,
  randomSource,
  characterIdFactory,
}: GenerateCharacterOptions): CandidateCharacter {
  const characterId = characterIdFactory()

  if (characterId.length === 0) {
    throw new Error('Cannot generate character: character ID is empty')
  }

  validateCharacterRarityAndStatsConfig({
    fixedMovementSpeed: config.fixedMovementSpeed,
    rarities: config.rarities,
    raritySystem: config.raritySystem,
    statConfigs: config.statConfigs,
  })

  const rarity = selectCharacterRarity(config.rarities, randomSource)
  const statBudget = calculateRarityStatBudget(
    rarity,
    config.raritySystem,
  )
  const stats = allocateCharacterStats({
    budget: statBudget,
    fixedMovementSpeed: config.fixedMovementSpeed,
    randomSource,
    statConfigs: config.statConfigs,
  })
  const name = selectRandomItem(config.names, randomSource, 'name')
  const portrait = selectRandomItem(
    config.portraits,
    randomSource,
    'portrait',
  )
  const profession = selectRandomItem(
    config.professions,
    randomSource,
    'profession',
  )
  const basicAttack = selectRandomItem(
    config.basicAttacks,
    randomSource,
    'basic attack',
  )
  const activeSkill = selectRandomItem(
    config.activeSkills,
    randomSource,
    'active skill',
  )
  const passiveAbility = selectRandomItem(
    config.passiveAbilities,
    randomSource,
    'passive ability',
  )

  return {
    id: characterId,
    name,
    portraitId: portrait.id,
    professionId: profession.id,
    rarity: rarity.id,
    stats,
    basicAttackId: basicAttack.id,
    activeSkillId: activeSkill.id,
    activeSkillProgress: {
      level: 1,
      experience: 0,
      branch: null,
    },
    passiveAbilityId: passiveAbility.id,
    passiveAbilityProgress: {
      level: 1,
      experience: 0,
    },
    lifetimeFusionExperienceReceived: 0,
    status: 'candidate',
    recruitedAtRoundSeconds: null,
    idleSinceRoundSeconds: null,
  }
}
