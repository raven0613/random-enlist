import type {
  CharacterGenerationConfig,
} from '../../configs/character/characterGenerationConfig.ts'
import type {
  CharacterStatRange,
} from '../../configs/character/characterStats.ts'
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

function getRandomValue(
  randomSource: RandomSource,
  valueContext: string,
): number {
  const randomValue = randomSource()

  if (
    !Number.isFinite(randomValue)
    || randomValue < 0
    || randomValue >= 1
  ) {
    throw new Error(
      `Cannot generate character ${valueContext}: random source returned ${randomValue}; expected a finite number from 0 (inclusive) to 1 (exclusive)`,
    )
  }

  return randomValue
}

function selectRandomItem<Item>(
  items: readonly Item[],
  randomSource: RandomSource,
  itemContext: string,
): Item {
  if (items.length === 0) {
    throw new Error(`Cannot generate character: ${itemContext} pool is empty`)
  }

  const randomValue = getRandomValue(randomSource, itemContext)
  const selectedItem = items[Math.floor(randomValue * items.length)]

  if (selectedItem === undefined) {
    throw new Error(
      `Cannot generate character ${itemContext}: calculated index is outside the config pool`,
    )
  }

  return selectedItem
}

function generateStatValue(
  range: CharacterStatRange,
  randomSource: RandomSource,
  statName: string,
): number {
  const { min, max, step } = range

  if (
    !Number.isFinite(min)
    || !Number.isFinite(max)
    || !Number.isFinite(step)
    || min > max
    || step <= 0
  ) {
    throw new Error(
      `Cannot generate character ${statName}: invalid stat range ${JSON.stringify(range)}`,
    )
  }

  const unroundedStepCount = (max - min) / step
  const stepCount = Math.round(unroundedStepCount)

  if (Math.abs(unroundedStepCount - stepCount) > Number.EPSILON * 10) {
    throw new Error(
      `Cannot generate character ${statName}: range span must be divisible by step`,
    )
  }

  const randomValue = getRandomValue(randomSource, `${statName} stat`)
  const selectedStep = Math.floor(randomValue * (stepCount + 1))

  return Number((min + selectedStep * step).toFixed(10))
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
  const stats = {
    health: generateStatValue(
      config.statRanges.health,
      randomSource,
      'health',
    ),
    attack: generateStatValue(
      config.statRanges.attack,
      randomSource,
      'attack',
    ),
    defense: generateStatValue(
      config.statRanges.defense,
      randomSource,
      'defense',
    ),
    attacksPerSecond: generateStatValue(
      config.statRanges.attacksPerSecond,
      randomSource,
      'attacks per second',
    ),
    movementSpeed: generateStatValue(
      config.statRanges.movementSpeed,
      randomSource,
      'movement speed',
    ),
  }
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
