import {
  FORMATION_CONFIG,
} from '../../../src/configs/combat/formationConfig.ts'
import {
  FUSION_CONFIG,
} from '../../../src/configs/fusion/fusionConfig.ts'
import type {
  RosterCharacter,
} from '../../../src/service/character/characterTypes.ts'

export interface BalanceCharacterConfig {
  readonly id: string
  readonly rarity: RosterCharacter['rarity']
  readonly basicAttackId: RosterCharacter['basicAttackId']
  readonly activeSkillId: RosterCharacter['activeSkillId']
  readonly activeSkillBranch:
    RosterCharacter['activeSkillProgress']['branch']
  readonly activeSkillLevel: number
  readonly passiveAbilityId:
    RosterCharacter['passiveAbilityId']
  readonly passiveLevel: number
  readonly statProfile: 'durability' | 'damage' | 'support'
}

export const BALANCE_FORMATION_USAGE_RATIO = 0.35

export const HIGH_INVESTMENT_PARTY = [
  {
    id: 'tank',
    rarity: 'R',
    basicAttackId: 'heavy_hammer',
    activeSkillId: 'shield_bash',
    activeSkillBranch: 'B',
    activeSkillLevel:
      FUSION_CONFIG.activeSkillProgression.maximumLevel,
    passiveAbilityId: 'iron_stance',
    passiveLevel: 1,
    statProfile: 'durability',
  },
  {
    id: 'melee-damage',
    rarity: 'SR',
    basicAttackId: 'slash',
    activeSkillId: 'expose_thrust',
    activeSkillBranch: 'B',
    activeSkillLevel:
      FUSION_CONFIG.activeSkillProgression.maximumLevel,
    passiveAbilityId: 'victory_pursuit',
    passiveLevel:
      FUSION_CONFIG.passiveAbilityProgression.maximumLevel,
    statProfile: 'damage',
  },
  {
    id: 'poison-damage',
    rarity: 'SSR',
    basicAttackId: 'magic_bolt',
    activeSkillId: 'poison_knife',
    activeSkillBranch: 'A',
    activeSkillLevel:
      FUSION_CONFIG.activeSkillProgression.maximumLevel,
    passiveAbilityId: 'precision_calibration',
    passiveLevel:
      FUSION_CONFIG.passiveAbilityProgression.maximumLevel,
    statProfile: 'damage',
  },
  {
    id: 'ranged-damage',
    rarity: 'SSR',
    basicAttackId: 'piercing_shot',
    activeSkillId: 'gale_arrow',
    activeSkillBranch: 'B',
    activeSkillLevel:
      FUSION_CONFIG.activeSkillProgression.maximumLevel,
    passiveAbilityId: 'skilled_hands',
    passiveLevel:
      FUSION_CONFIG.passiveAbilityProgression.maximumLevel,
    statProfile: 'damage',
  },
  {
    id: 'healer',
    rarity: 'R',
    basicAttackId: 'magic_bolt',
    activeSkillId: 'emergency_heal',
    activeSkillBranch: 'B',
    activeSkillLevel:
      FUSION_CONFIG.activeSkillProgression.maximumLevel,
    passiveAbilityId: 'rescue_instinct',
    passiveLevel: 1,
    statProfile: 'support',
  },
] as const satisfies readonly BalanceCharacterConfig[]

export const STANDARD_FORMATION_ORDER = [
  'healer',
  'ranged-damage',
  'poison-damage',
  'melee-damage',
  'tank',
] as const

export const REASONABLE_PARTY: readonly BalanceCharacterConfig[] =
  HIGH_INVESTMENT_PARTY.map((character) => ({
    ...character,
    rarity: 'SR',
    activeSkillLevel:
      FUSION_CONFIG.activeSkillProgression.maximumLevel - 2,
    passiveLevel: Math.max(
      1,
      FUSION_CONFIG.passiveAbilityProgression.maximumLevel - 3,
    ),
  }))

export const UNFORMED_PARTY: readonly BalanceCharacterConfig[] =
  Array.from(
    { length: FORMATION_CONFIG.maxPlayerFormationSize },
    (_, index) => ({
      id: `unformed-damage-${index + 1}`,
      rarity: 'SR',
      basicAttackId: 'magic_bolt',
      activeSkillId: 'arc_cannon',
      activeSkillBranch: null,
      activeSkillLevel: 1,
      passiveAbilityId: 'victory_pursuit',
      passiveLevel: 1,
      statProfile: 'damage',
    }),
  )

export const BALANCED_EXPEDITION_ABILITY_IDS = [
  'relentless_assault', 'reinforced_armor',
  'field_rations', 'quickened_drill',
  'vanguard_oath', 'finishing_rhythm',
] as const

export const HIGH_INVESTMENT_EXPEDITION_BUILDS = [
  BALANCED_EXPEDITION_ABILITY_IDS,
  [
    'field_rations',
    'field_rations',
    'reinforced_armor',
    'reinforced_armor',
    'relentless_assault',
    'finishing_rhythm',
  ],
] as const satisfies readonly (readonly string[])[]
