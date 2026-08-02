import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CHAMPION_CONFIG,
} from '../../../src/configs/champion/championConfig.ts'
import {
  CHARACTER_RARITY_SYSTEM_CONFIG,
} from '../../../src/configs/character/characterRarities.ts'
import {
  CHARACTER_ALLOCATABLE_STATS,
  PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
} from '../../../src/configs/character/characterStats.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  FORMATION_CONFIG,
} from '../../../src/configs/combat/formationConfig.ts'
import {
  calculateCharacterStatInvestment,
} from '../../../src/service/character/stats/characterStatAllocation.ts'
import {
  normalizeCharacterStatsToBudget,
} from '../../../src/service/character/stats/normalizeCharacterStatsToBudget.ts'
import {
  createChampionBattleSetup,
  createChampionSnapshotFromVictory,
  createDefaultChampionSnapshot,
} from '../../../src/service/champion/championBattle.ts'
import {
  BattleRunner,
} from '../../../src/service/combat/battle/BattleRunner.ts'
import type {
  BattleSetup,
} from '../../../src/service/combat/battle/combatTypes.ts'
import type {
  ChampionChallengerSnapshot,
} from '../../../src/service/champion/championTypes.ts'

const EXPECTED_TEAM_SIZE =
  FORMATION_CONFIG.maxPlayerFormationSize

function runChampionBattle(setup: BattleSetup) {
  const runner = new BattleRunner(setup, BATTLE_CONFIG)
  const eventTypes: string[] = []
  const maximumStepCount = 30_000

  for (let step = 0; step < maximumStepCount; step += 1) {
    eventTypes.push(
      ...runner.advance(BATTLE_CONFIG.fixedStepSeconds).map(
        ({ type }) => type,
      ),
    )
    const snapshot = runner.getSnapshot()

    assert.equal(snapshot.scenario.type, 'arena')
    assert.ok(
      snapshot.combatants.every(
        ({ defenseProfile }) => defenseProfile === null,
      ),
    )

    if (snapshot.phase === 'finished') {
      return {
        eventTypes,
        outcome: snapshot.outcome,
        simulationTimeSeconds: snapshot.simulationTimeSeconds,
        survivingPlayers: snapshot.combatants.filter(
          ({ isAlive, teamId }) => isAlive && teamId === 'player',
        ).length,
        survivingEnemies: snapshot.combatants.filter(
          ({ isAlive, teamId }) => isAlive && teamId === 'enemy',
        ).length,
      }
    }
  }

  throw new Error(
    `Champion regression exceeded ${maximumStepCount} fixed steps`,
  )
}

test('normalizes R, SR, and SSR investment shapes to the shared SR budget', () => {
  const sourceStats = [
    {
      health: 108,
      attack: 12,
      defense: 6,
      attacksPerSecond: 0.9,
      movementSpeed: PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
    },
    {
      health: 112,
      attack: 12,
      defense: 6,
      attacksPerSecond: 0.9,
      movementSpeed: PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
    },
    {
      health: 116,
      attack: 12,
      defense: 6,
      attacksPerSecond: 0.9,
      movementSpeed: PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
    },
  ] as const
  const normalized = sourceStats.map((stats) =>
    normalizeCharacterStatsToBudget({
      fixedMovementSpeed:
        PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
      sourceStats: stats,
      statConfigs: CHARACTER_ALLOCATABLE_STATS,
      targetBudget:
        CHARACTER_RARITY_SYSTEM_CONFIG.standardStatBudget,
    })
  )

  for (const [index, stats] of normalized.entries()) {
    const source = sourceStats[index]

    assert.ok(source)
    assert.equal(
      calculateCharacterStatInvestment(
        stats,
        CHARACTER_ALLOCATABLE_STATS,
      ).total,
      CHARACTER_RARITY_SYSTEM_CONFIG.standardStatBudget,
    )
    assert.equal(
      stats.movementSpeed,
      PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
    )
    const sourceInvestment =
      calculateCharacterStatInvestment(
        source,
        CHARACTER_ALLOCATABLE_STATS,
      )
    const normalizedInvestment =
      calculateCharacterStatInvestment(
        stats,
        CHARACTER_ALLOCATABLE_STATS,
      )
    const strongestSourceStat = Object.entries(
      sourceInvestment.byStat,
    ).sort(
      (first, second) => second[1] - first[1],
    )[0]?.[0] as keyof typeof normalizedInvestment.byStat

    assert.ok(strongestSourceStat)
    assert.ok(
      Object.values(normalizedInvestment.byStat).every(
        (investment) =>
          normalizedInvestment.byStat[strongestSourceStat]
          >= investment,
      ),
    )
  }

  assert.deepEqual(
    normalizeCharacterStatsToBudget({
      fixedMovementSpeed:
        PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
      sourceStats: sourceStats[0],
      statConfigs: CHARACTER_ALLOCATABLE_STATS,
      targetBudget:
        CHARACTER_RARITY_SYSTEM_CONFIG.standardStatBudget,
    }),
    normalized[0],
  )
})

test('creates the configured human champion and mirrors both teams into one BattleSetup', () => {
  const champion = createDefaultChampionSnapshot(
    CHAMPION_CONFIG,
  )
  const challenger = {
    id: 'challenger:1',
    name: '本輪五人',
    members: champion.members.map((member, index) => ({
      ...member,
      id: `challenger-${index + 1}`,
      name: `挑戰者 ${index + 1}`,
      activeSkillLevel: index + 1,
    })),
  } satisfies ChampionChallengerSnapshot
  const setup = createChampionBattleSetup({
    battleConfig: BATTLE_CONFIG,
    champion,
    challenger,
  })

  assert.equal(champion.members.length, EXPECTED_TEAM_SIZE)
  assert.equal(setup.teams.player.length, EXPECTED_TEAM_SIZE)
  assert.equal(setup.teams.enemy.length, EXPECTED_TEAM_SIZE)
  assert.deepEqual(
    setup.teams.player.map(({ activeSkillLevel }) =>
      activeSkillLevel
    ),
    challenger.members.map(({ activeSkillLevel }) =>
      activeSkillLevel
    ),
  )
  assert.ok(
    setup.teams.player.every(
      ({ teamId, side }) =>
        teamId === 'player' && side === 'left',
    ),
  )
  assert.ok(
    setup.teams.enemy.every(
      ({ teamId, side }) =>
        teamId === 'enemy' && side === 'right',
    ),
  )

  const promoted = createChampionSnapshotFromVictory({
    challenger,
    createdRoundSequence: 3,
    rulesVersion: CHAMPION_CONFIG.rulesVersion,
  })

  assert.equal(promoted.name, challenger.name)
  assert.equal(promoted.createdRoundSequence, 3)
  assert.equal(promoted.roundsDefended, 0)
  assert.deepEqual(promoted.members, challenger.members)
})

test('runs the complete five-on-five champion arena deterministically without defense state or events', () => {
  const champion = createDefaultChampionSnapshot(CHAMPION_CONFIG)
  const challenger = {
    id: 'challenger:regression',
    name: '冠軍完整回歸隊',
    members: champion.members.map((member, index) => ({
      ...member,
      id: `regression-${index + 1}`,
      name: `回歸挑戰者 ${index + 1}`,
      stats: {
        ...member.stats,
        health: member.stats.health * 2,
        attack: member.stats.attack * 2,
        defense: member.stats.defense * 2,
      },
    })),
  } satisfies ChampionChallengerSnapshot
  const setup = createChampionBattleSetup({
    battleConfig: BATTLE_CONFIG,
    champion,
    challenger,
  })
  const first = runChampionBattle(setup)
  const second = runChampionBattle(setup)
  const defenseEventTypes = new Set([
    'wave_started',
    'outpost_attack_started',
    'outpost_attack_cancelled',
    'outpost_attack_completed',
    'outpost_damaged',
  ])

  assert.deepEqual(second, first)
  assert.equal(first.outcome, 'player_victory')
  assert.ok(first.survivingPlayers > 0)
  assert.equal(first.survivingEnemies, 0)
  assert.equal(
    first.eventTypes.some((type) => defenseEventTypes.has(type)),
    false,
  )
})
