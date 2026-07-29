import assert from 'node:assert/strict'
import test from 'node:test'
import {
  PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
  CHARACTER_ALLOCATABLE_STATS,
} from '../../../src/configs/character/characterStats.ts'
import {
  CHARACTER_RARITIES,
  CHARACTER_RARITY_SYSTEM_CONFIG,
} from '../../../src/configs/character/characterRarities.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  FORMATION_CONFIG,
} from '../../../src/configs/combat/formationConfig.ts'
import {
  MONSTERS,
} from '../../../src/configs/combat/monsters.ts'
import {
  FUSION_CONFIG,
} from '../../../src/configs/fusion/fusionConfig.ts'
import {
  LEVEL_CONTENT,
} from '../../../src/configs/levels/levelContent.ts'
import type {
  RosterCharacter,
} from '../../../src/service/character/characterTypes.ts'
import {
  calculateRarityStatBudget,
} from '../../../src/service/character/stats/calculateRarityStatBudget.ts'
import {
  normalizeCharacterStatsToBudget,
} from '../../../src/service/character/stats/normalizeCharacterStatsToBudget.ts'
import {
  BattleRunner,
} from '../../../src/service/combat/battle/BattleRunner.ts'
import {
  createBattleSetup,
} from '../../../src/service/combat/battle/createBattleSetup.ts'
import type {
  BattleOutcome,
  BattleSetup,
} from '../../../src/service/combat/battle/combatTypes.ts'
import type {
  FormationData,
} from '../../../src/service/combat/formation/formationTypes.ts'
import {
  assignFormationMember,
  createEmptyFormation,
} from '../../../src/service/combat/formation/formationOperations.ts'
import {
  applyExpeditionAbilities,
} from '../../../src/service/levels/applyExpeditionAbilities.ts'
import {
  generateRoundLevelMap,
} from '../../../src/service/levels/generateRoundLevelMap.ts'

interface BalanceCharacterConfig {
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

interface BattleSummary {
  readonly firstPlayerDefeatTimeSeconds: number | null
  readonly outcome: BattleOutcome
  readonly simulationTimeSeconds: number
  readonly survivingPlayerCount: number
  readonly playerHealthRatio: number
  readonly bossHealthRatio: number
}

const HIGH_INVESTMENT_PARTY = [
  {
    id: 'tank',
    rarity: 'R',
    basicAttackId: 'heavy_hammer',
    activeSkillId: 'shield_bash',
    activeSkillBranch: 'B',
    activeSkillLevel: FUSION_CONFIG.activeSkillProgression.maximumLevel,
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
    activeSkillLevel: FUSION_CONFIG.activeSkillProgression.maximumLevel,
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
    activeSkillLevel: FUSION_CONFIG.activeSkillProgression.maximumLevel,
    passiveAbilityId: 'precision_calibration',
    passiveLevel: FUSION_CONFIG.passiveAbilityProgression.maximumLevel,
    statProfile: 'damage',
  },
  {
    id: 'ranged-damage',
    rarity: 'SSR',
    basicAttackId: 'piercing_shot',
    activeSkillId: 'gale_arrow',
    activeSkillBranch: 'B',
    activeSkillLevel: FUSION_CONFIG.activeSkillProgression.maximumLevel,
    passiveAbilityId: 'skilled_hands',
    passiveLevel: FUSION_CONFIG.passiveAbilityProgression.maximumLevel,
    statProfile: 'damage',
  },
  {
    id: 'healer',
    rarity: 'R',
    basicAttackId: 'magic_bolt',
    activeSkillId: 'emergency_heal',
    activeSkillBranch: 'B',
    activeSkillLevel: FUSION_CONFIG.activeSkillProgression.maximumLevel,
    passiveAbilityId: 'rescue_instinct',
    passiveLevel: 1,
    statProfile: 'support',
  },
] as const satisfies readonly BalanceCharacterConfig[]

const STANDARD_FORMATION_ORDER = [
  'healer',
  'ranged-damage',
  'poison-damage',
  'melee-damage',
  'tank',
] as const

const REASONABLE_PARTY: readonly BalanceCharacterConfig[] =
  HIGH_INVESTMENT_PARTY.map((character) => ({
    ...character,
    rarity: 'SR',
    activeSkillLevel:
      FUSION_CONFIG.activeSkillProgression.maximumLevel - 2,
    passiveLevel: Math.max(
      1,
      FUSION_CONFIG.passiveAbilityProgression.maximumLevel
        - 3,
    ),
  }))

const UNFORMED_PARTY: readonly BalanceCharacterConfig[] =
  Array.from(
    {
      length: FORMATION_CONFIG.maxPlayerFormationSize,
    },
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

const BALANCED_EXPEDITION_ABILITY_IDS = [
  'relentless_assault', 'reinforced_armor',
  'field_rations', 'quickened_drill',
  'vanguard_oath', 'finishing_rhythm',
] as const

const HIGH_INVESTMENT_EXPEDITION_BUILDS = [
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

function createProfileSourceStats(
  statProfile: BalanceCharacterConfig['statProfile'],
): RosterCharacter['stats'] {
  const base = (
    statName: keyof typeof CHARACTER_ALLOCATABLE_STATS,
  ) => CHARACTER_ALLOCATABLE_STATS[statName].base
  const maximum = (
    statName: keyof typeof CHARACTER_ALLOCATABLE_STATS,
  ) => CHARACTER_ALLOCATABLE_STATS[statName].max

  switch (statProfile) {
    case 'durability':
      return {
        health: maximum('health'),
        attack: base('attack'),
        defense: maximum('defense'),
        attacksPerSecond: base('attacksPerSecond'),
        movementSpeed: PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
      }
    case 'damage':
      return {
        health: base('health'),
        attack: maximum('attack'),
        defense: base('defense'),
        attacksPerSecond: maximum('attacksPerSecond'),
        movementSpeed: PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
      }
    case 'support':
      return {
        health: maximum('health'),
        attack: maximum('attack'),
        defense: maximum('defense'),
        attacksPerSecond: base('attacksPerSecond'),
        movementSpeed: PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
      }
  }
}

function createStats(
  rarity: RosterCharacter['rarity'],
  statProfile: BalanceCharacterConfig['statProfile'],
): RosterCharacter['stats'] {
  const rarityConfig = CHARACTER_RARITIES.find(
    ({ id }) => id === rarity,
  )

  assert.ok(rarityConfig)

  return normalizeCharacterStatsToBudget({
    fixedMovementSpeed: PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
    sourceStats: createProfileSourceStats(statProfile),
    statConfigs: CHARACTER_ALLOCATABLE_STATS,
    targetBudget: calculateRarityStatBudget(
      rarityConfig,
      CHARACTER_RARITY_SYSTEM_CONFIG,
    ),
  })
}

function createBalanceCharacter({
  activeSkillBranch,
  activeSkillId,
  activeSkillLevel,
  basicAttackId,
  id,
  passiveAbilityId,
  passiveLevel,
  rarity,
  statProfile,
}: BalanceCharacterConfig): RosterCharacter {
  return {
    id,
    name: id,
    portraitId: 'ember',
    professionId: 'engineer',
    rarity,
    stats: createStats(rarity, statProfile),
    basicAttackId,
    activeSkillId,
    activeSkillProgress: {
      level: activeSkillLevel,
      experience: 0,
      branch: activeSkillBranch,
    },
    passiveAbilityId,
    passiveAbilityProgress: {
      level: passiveLevel,
      experience: 0,
    },
    lifetimeFusionExperienceReceived: 0,
    status: 'fighting',
    recruitedAtRoundSeconds: 0,
    idleSinceRoundSeconds: null,
  }
}

function createBalanceFormation(
  characterIds: readonly string[],
): FormationData {
  let formation = createEmptyFormation({
    config: FORMATION_CONFIG,
    formationId: 'final-boss-balance',
    formationName: '最終 Boss 平衡代表隊',
  })

  for (const characterId of characterIds) {
    const result = assignFormationMember({
      characterId,
      config: FORMATION_CONFIG,
      formation,
    })

    assert.equal(result.ok, true)

    if (!result.ok) {
      throw new Error(
        `Cannot assign balance character ${characterId}: ${result.reason}`,
      )
    }

    formation = result.formation
  }

  return formation
}

function createFinalBossSetup({
  abilityIds = BALANCED_EXPEDITION_ABILITY_IDS,
  formationOrder,
  party,
}: {
  readonly abilityIds?: readonly string[]
  readonly formationOrder: readonly string[]
  readonly party: readonly BalanceCharacterConfig[]
}): BattleSetup {
  const roundMap = generateRoundLevelMap({
    content: LEVEL_CONTENT,
    monsters: MONSTERS,
    randomSource: () => 0,
  })
  const bossNode = roundMap.finalStage.nodes.find(
    ({ id }) => id === roundMap.finalStage.bossNodeId,
  )

  assert.equal(bossNode?.type, 'boss')

  if (bossNode?.type !== 'boss') {
    throw new Error('Configured final stage has no boss encounter')
  }

  const setup = createBattleSetup({
    battleConfig: BATTLE_CONFIG,
    encounter: bossNode.encounter,
    formation: createBalanceFormation(formationOrder),
    monsters: MONSTERS,
    roster: party.map(createBalanceCharacter),
  })

  return applyExpeditionAbilities({
    abilities: LEVEL_CONTENT.expeditionAbilities,
    abilityIds,
    setup,
  })
}

function summarizeBattle(setup: BattleSetup): BattleSummary {
  const runner = new BattleRunner(setup, BATTLE_CONFIG)
  const maximumStepCount = 30_000
  const playerIds = new Set(
    setup.teams.player.map(({ instanceId }) => instanceId),
  )
  let firstPlayerDefeatTimeSeconds: number | null = null

  for (let step = 0; step < maximumStepCount; step += 1) {
    const events = runner.advance(BATTLE_CONFIG.fixedStepSeconds)
    const snapshot = runner.getSnapshot()

    if (
      firstPlayerDefeatTimeSeconds === null
      && events.some(
        (event) =>
          event.type === 'combatant_defeated'
          && playerIds.has(event.combatantId),
      )
    ) {
      firstPlayerDefeatTimeSeconds =
        snapshot.simulationTimeSeconds
    }

    if (snapshot.phase === 'finished') {
      const players = snapshot.combatants.filter(
        ({ teamId }) => teamId === 'player',
      )
      const boss = snapshot.combatants.find(
        ({ sourceId, teamId }) =>
          teamId === 'enemy'
          && sourceId
            === LEVEL_CONTENT.finalMission.bossMonsterId,
      )
      const getHealthRatio = (
        combatants: typeof snapshot.combatants,
      ) => {
        const maximumHealth = combatants.reduce(
          (total, combatant) =>
            total + combatant.stats.health,
          0,
        )
        const currentHealth = combatants.reduce(
          (total, combatant) =>
            total + Math.max(combatant.currentHealth, 0),
          0,
        )

        return currentHealth / maximumHealth
      }

      assert.ok(snapshot.outcome)
      assert.ok(boss)

      return {
        firstPlayerDefeatTimeSeconds,
        outcome: snapshot.outcome,
        simulationTimeSeconds:
          snapshot.simulationTimeSeconds,
        survivingPlayerCount: players.filter(
          ({ isAlive }) => isAlive,
        ).length,
        playerHealthRatio: getHealthRatio(players),
        bossHealthRatio:
          Math.max(boss.currentHealth, 0)
          / boss.stats.health,
      }
    }
  }

  throw new Error(
    `Final Boss balance simulation exceeded ${maximumStepCount} fixed steps`,
  )
}

function summarizeDeterministically(setup: BattleSetup): BattleSummary {
  const summary = summarizeBattle(setup)
  assert.deepEqual(summarizeBattle(setup), summary)
  return summary
}

test('high-investment relic-free standard party defeats the configured final boss', () => {
  for (const abilityIds of HIGH_INVESTMENT_EXPEDITION_BUILDS) {
    const setup = createFinalBossSetup({
      abilityIds,
      formationOrder: STANDARD_FORMATION_ORDER,
      party: HIGH_INVESTMENT_PARTY,
    })
    const firstSummary = summarizeDeterministically(setup)
    const failureContext = JSON.stringify(firstSummary)

    assert.equal(firstSummary.outcome, 'player_victory', failureContext)
    assert.ok(firstSummary.survivingPlayerCount > 0, failureContext)
    assert.ok(firstSummary.playerHealthRatio > 0, failureContext)
    assert.equal(firstSummary.bossHealthRatio, 0, failureContext)
  }
})

test('reasonable all-SR relic-free standard party defeats the configured final boss', () => {
  const summary = summarizeDeterministically(
    createFinalBossSetup({
      formationOrder: STANDARD_FORMATION_ORDER,
      party: REASONABLE_PARTY,
    }),
  )
  const failureContext = JSON.stringify(summary)

  assert.equal(
    summary.outcome,
    'player_victory',
    failureContext,
  )
  assert.ok(summary.survivingPlayerCount > 0, failureContext)
  assert.equal(summary.bossHealthRatio, 0, failureContext)
})

test('an unformed relic-free damage-only party still loses to the configured final boss', () => {
  const summary = summarizeDeterministically(
    createFinalBossSetup({
      formationOrder: UNFORMED_PARTY.map(({ id }) => id),
      party: UNFORMED_PARTY,
    }),
  )
  const failureContext = JSON.stringify(summary)

  assert.equal(
    summary.outcome,
    'player_defeat',
    failureContext,
  )
  assert.equal(
    summary.survivingPlayerCount,
    0,
    failureContext,
  )
  assert.ok(summary.bossHealthRatio > 0, failureContext)
})
