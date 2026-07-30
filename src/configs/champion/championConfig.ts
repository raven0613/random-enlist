export interface ChampionConfig {
  readonly rulesVersion: number
  readonly seedVersion: string
  readonly standardQualityIndex: number
  readonly temporaryMapAccessEnabled: boolean
  readonly defaultChampion: {
    readonly id: string
    readonly name: string
    readonly createdRoundSequence: number
    readonly roundsDefended: number
    readonly members: readonly {
      readonly id: string
      readonly name: string
      readonly portraitId:
      import('../character/characterPortraits.ts').CharacterPortraitId
      readonly professionId:
      import('../character/professions.ts').ProfessionId
      readonly rarity:
      import('../character/characterRarities.ts').CharacterRarityId
      readonly formationPositionX: number
      readonly stats: {
        readonly health: number
        readonly attack: number
        readonly defense: number
        readonly attacksPerSecond: number
      }
      readonly basicAttackId:
      import('../combat/basicAttacks.ts').BasicAttackId
      readonly activeSkillId:
      import('../combat/activeSkills.ts').ActiveSkillId
      readonly activeSkillLevel: number
      readonly activeSkillBranch:
      import('../combat/activeSkills.ts').ActiveSkillBranch | null
      readonly passiveAbilityId:
      import('../combat/passiveAbilities.ts').PassiveAbilityId
      readonly passiveAbilityLevel: number
    }[]
  }
}

export const CHAMPION_CONFIG = {
  rulesVersion: 1,
  seedVersion: 'champion-seed-v1',
  standardQualityIndex: 100,
  temporaryMapAccessEnabled: false,
  defaultChampion: {
    id: 'default-champion-v1',
    name: '冠軍',
    createdRoundSequence: 0,
    roundsDefended: 0,
    members: [
      {
        id: 'default-vanguard',
        name: '羅文',
        portraitId: 'sand',
        professionId: 'carpenter',
        rarity: 'SR',
        formationPositionX: 0.88,
        stats: {
          health: 117,
          attack: 9,
          defense: 8,
          attacksPerSecond: 0.9,
        },
        basicAttackId: 'heavy_hammer',
        activeSkillId: 'shield_bash',
        activeSkillLevel: 1,
        activeSkillBranch: null,
        passiveAbilityId: 'robust_physique',
        passiveAbilityLevel: 1,
      },
      {
        id: 'default-duelist',
        name: '薇拉',
        portraitId: 'rose',
        professionId: 'journalist',
        rarity: 'SR',
        formationPositionX: 0.7,
        stats: {
          health: 107,
          attack: 12,
          defense: 7,
          attacksPerSecond: 0.9,
        },
        basicAttackId: 'slash',
        activeSkillId: 'expose_thrust',
        activeSkillLevel: 1,
        activeSkillBranch: null,
        passiveAbilityId: 'precision_calibration',
        passiveAbilityLevel: 1,
      },
      {
        id: 'default-assassin',
        name: '席恩',
        portraitId: 'violet',
        professionId: 'chef',
        rarity: 'SR',
        formationPositionX: 0.5,
        stats: {
          health: 103,
          attack: 14,
          defense: 5,
          attacksPerSecond: 0.95,
        },
        basicAttackId: 'slash',
        activeSkillId: 'poison_knife',
        activeSkillLevel: 1,
        activeSkillBranch: null,
        passiveAbilityId: 'skilled_hands',
        passiveAbilityLevel: 1,
      },
      {
        id: 'default-ranger',
        name: '米菈',
        portraitId: 'moss',
        professionId: 'hunter',
        rarity: 'SR',
        formationPositionX: 0.3,
        stats: {
          health: 100,
          attack: 13,
          defense: 5,
          attacksPerSecond: 1.05,
        },
        basicAttackId: 'piercing_shot',
        activeSkillId: 'gale_arrow',
        activeSkillLevel: 1,
        activeSkillBranch: null,
        passiveAbilityId: 'light_step',
        passiveAbilityLevel: 1,
      },
      {
        id: 'default-support',
        name: '伊芙',
        portraitId: 'dawn',
        professionId: 'doctor',
        rarity: 'SR',
        formationPositionX: 0.12,
        stats: {
          health: 110,
          attack: 10,
          defense: 6,
          attacksPerSecond: 1.05,
        },
        basicAttackId: 'magic_bolt',
        activeSkillId: 'emergency_heal',
        activeSkillLevel: 1,
        activeSkillBranch: null,
        passiveAbilityId: 'rescue_instinct',
        passiveAbilityLevel: 1,
      },
    ],
  },
} as const satisfies ChampionConfig

export const CHAMPION_CONFIG_VERSIONS:
Readonly<Record<number, ChampionConfig>> = {
  [CHAMPION_CONFIG.rulesVersion]: CHAMPION_CONFIG,
}
