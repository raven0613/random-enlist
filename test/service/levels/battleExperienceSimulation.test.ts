import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  MONSTERS,
} from '../../../src/configs/combat/monsters.ts'
import {
  simulateBattleExperience,
} from '../../../src/service/levels/balance/battleExperienceSimulation.ts'
import {
  resolveActiveSkillConfig,
} from '../../../src/service/combat/skills/resolveActiveSkillConfig.ts'
import {
  createDefenseEnemyCountVariant,
} from '../../../src/service/levels/balance/defenseEnemyCountVariant.ts'
import type {
  BattleCombatantSetup,
  BattleSetup,
} from '../../../src/service/combat/battle/combatTypes.ts'
import {
  createCombatantSetup,
} from '../combat/battleTestFixtures.ts'

const FIREBALL_CASTER_ATTACK = 100

function getDurableSlimeHealth(): number {
  const skill = resolveActiveSkillConfig({
    branch: 'C',
    level: 8,
    skillId: 'explosive_fireball',
  })
  const explosion = skill.effects.find(
    ({ effectId }) => effectId === 'fireball_explosion',
  )

  assert.equal(explosion?.type, 'damage')
  if (explosion?.type !== 'damage') {
    throw new Error('Missing fireball explosion damage effect')
  }

  return explosion.damageMultiplier * FIREBALL_CASTER_ATTACK * 2
}

function createSlime(
  instanceId: string,
  positionX: number,
): BattleCombatantSetup {
  const slime = MONSTERS.find(({ id }) => id === 'moss_slime')

  assert.ok(slime)

  return createCombatantSetup({
    activeSkillId: slime.activeSkillId,
    basicAttackId: slime.basicAttackId,
    defenseProfile: slime.defenseProfile,
    instanceId,
    passiveAbilities: slime.passiveAbilities,
    positionX,
    sourceId: slime.id,
    stats: {
      attack: 1,
      attacksPerSecond: 0.1,
      defense: 0,
      health: getDurableSlimeHealth(),
      movementSpeed: slime.stats.movementSpeed,
    },
    teamId: 'enemy',
  })
}

function createSetup(): BattleSetup {
  const focus = createCombatantSetup({
    activeSkillBranch: 'C',
    activeSkillId: 'explosive_fireball',
    activeSkillLevel: 8,
    basicAttackId: 'magic_bolt',
    instanceId: 'focus-caster',
    positionX: 45,
    stats: {
      attack: FIREBALL_CASTER_ATTACK,
      attacksPerSecond: 0.01,
      defense: 20,
      health: 2_000,
      movementSpeed: 80,
    },
  })

  return {
    encounterId: 'experience-metrics',
    scenario: {
      type: 'defense',
      outpostMaximumDurability:
        BATTLE_CONFIG.defenseOutpostBaseDurability,
      waves: [
        {
          id: 'wave-1',
          arrivalTimeSeconds: 0,
          combatants: [
            createSlime('wave-1-a', 88),
            createSlime('wave-1-b', 91),
          ],
        },
        {
          id: 'wave-2',
          arrivalTimeSeconds: 1,
          combatants: [
            createSlime('wave-2-a', 92),
            createSlime('wave-2-b', 95),
          ],
        },
      ],
    },
    teams: {
      player: [focus],
      enemy: [],
    },
  }
}

function createAlly(): BattleCombatantSetup {
  return createCombatantSetup({
    activeSkillBranch: 'A',
    activeSkillId: 'arc_cannon',
    activeSkillLevel: 8,
    basicAttackId: 'magic_bolt',
    instanceId: 'other-caster',
    positionX: 35,
    stats: {
      attack: 10,
      attacksPerSecond: 0.01,
      defense: 20,
      health: 2_000,
      movementSpeed: 80,
    },
  })
}

test('battle experience simulation produces deterministic player-visible metrics', () => {
  const setup = createSetup()
  const first = simulateBattleExperience({
    battleConfig: BATTLE_CONFIG,
    focusCombatantId: 'focus-caster',
    maximumStepCount: 10_000,
    setup,
  })
  const second = simulateBattleExperience({
    battleConfig: BATTLE_CONFIG,
    focusCombatantId: 'focus-caster',
    maximumStepCount: 10_000,
    setup,
  })

  assert.deepEqual(second, first)
  assert.equal(first.outcome, 'player_victory')
  assert.equal(first.startedWaveCount, 2)
  assert.equal(first.clearedWaveCount, 2)
  assert.ok(first.maximumLivingEnemyCount >= 4)
  assert.ok(first.waveOverlapSeconds > 0)
  assert.ok(first.focusSkillCastCount > 0)
  assert.equal(
    Object.values(
      first.focusSkillCastTargetStatusCategoryCounts,
    ).reduce((total, count) => total + count, 0),
    first.focusSkillCastCount,
  )
  assert.ok(first.focusSkillDamage > 0)
  assert.ok(first.focusSkillDefeatCount > 0)
  assert.ok(
    first.focusStatusApplicationCounts.fireball_slow > 0,
  )
  assert.equal(first.remainingEnemyCount, 0)
  assert.equal(first.remainingEnemyHealthRatio, 0)
  assert.equal(first.survivingPlayerCount, 1)
  assert.equal(first.firstPlayerDefeatTimeSeconds, null)
})

test('battle experience simulation separates focus, ally, and enemy action pressure', () => {
  const setup = createSetup()
  const summary = simulateBattleExperience({
    battleConfig: BATTLE_CONFIG,
    focusCombatantId: 'focus-caster',
    maximumStepCount: 10_000,
    setup: {
      ...setup,
      teams: {
        ...setup.teams,
        player: [...setup.teams.player, createAlly()],
      },
    },
  })

  assert.ok(summary.otherPlayerSkillCastCount > 0)
  assert.ok(summary.enemyBasicAttackCount >= 0)
  assert.ok(summary.enemySkillCastCount >= 0)
  assert.ok(summary.playerDamageTaken >= 0)
})

test('enemy-count variants only add stable enemies to the largest defense wave', () => {
  const setup = createSetup()
  const variant = createDefenseEnemyCountVariant({
    createAddedEnemy: ({ addedEnemyIndex, wave }) =>
      createSlime(
        `${wave.id}:added-${addedEnemyIndex + 1}`,
        90 + addedEnemyIndex,
      ),
    setup,
    targetEnemyCount: 6,
  })

  assert.equal(variant.scenario.type, 'defense')
  if (variant.scenario.type !== 'defense') return

  assert.deepEqual(
    variant.scenario.waves[0],
    setup.scenario.type === 'defense'
      ? setup.scenario.waves[0]
      : null,
  )
  assert.equal(variant.scenario.waves[1]?.combatants.length, 6)
  assert.deepEqual(
    variant.scenario.waves[1]?.combatants.map(
      ({ instanceId }) => instanceId,
    ),
    [
      'wave-2-a',
      'wave-2-b',
      'wave-2:added-1',
      'wave-2:added-2',
      'wave-2:added-3',
      'wave-2:added-4',
    ],
  )

  const unchanged = createDefenseEnemyCountVariant({
    createAddedEnemy: () => {
      throw new Error('A lower target must not create enemies')
    },
    setup,
    targetEnemyCount: 1,
  })

  assert.deepEqual(unchanged, setup)
})
