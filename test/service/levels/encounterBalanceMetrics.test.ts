import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  MONSTERS,
} from '../../../src/configs/combat/monsters.ts'
import {
  BattleRunner,
} from '../../../src/service/combat/battle/BattleRunner.ts'
import type {
  BattleSetup,
} from '../../../src/service/combat/battle/combatTypes.ts'
import {
  createEncounterBalanceMetricCollector,
} from '../../../src/service/levels/balance/encounterBalanceMetrics.ts'
import {
  createCombatantSetup,
} from '../combat/battleTestFixtures.ts'

function createSwarmSetup(
  activeSkillLevel: number,
  activeSkillBranch: 'A' | 'B' | 'C' | null,
  mookHealth: number,
): BattleSetup {
  const slime = MONSTERS.find(({ id }) => id === 'moss_slime')
  assert.ok(slime)
  const player = createCombatantSetup({
    activeSkillId: 'explosive_fireball',
    activeSkillLevel,
    activeSkillBranch,
    basicAttackId: 'magic_bolt',
    instanceId: 'swarm-caster',
    positionX: 42,
    stats: {
      attack: 50,
      attacksPerSecond: 0.05,
      defense: 8,
      health: 2_000,
      movementSpeed: 80,
    },
  })
  const enemies = Array.from({ length: 8 }, (_, index) =>
    createCombatantSetup({
      activeSkillId: slime.activeSkillId,
      basicAttackId: slime.basicAttackId,
      defenseProfile: slime.defenseProfile,
      instanceId: `swarm-${index + 1}`,
      positionX: 90 + index,
      sourceId: slime.id,
      stats: {
        attack: 1,
        attacksPerSecond: 0.2,
        defense: 0,
        health: mookHealth,
        movementSpeed: slime.stats.movementSpeed,
      },
      teamId: 'enemy',
    }),
  )

  return {
    encounterId: `swarm-level-${activeSkillLevel}`,
    scenario: {
      type: 'defense',
      outpostMaximumDurability:
        BATTLE_CONFIG.defenseOutpostBaseDurability,
      waves: [{
        id: 'swarm-wave',
        arrivalTimeSeconds: 0,
        combatants: enemies,
      }],
    },
    teams: { player: [player], enemy: [] },
  }
}

function measure(
  activeSkillLevel: number,
  activeSkillBranch: 'A' | 'B' | 'C' | null = null,
  mookHealth = 80,
) {
  const runner = new BattleRunner(
    createSwarmSetup(
      activeSkillLevel,
      activeSkillBranch,
      mookHealth,
    ),
    BATTLE_CONFIG,
  )
  const collector = createEncounterBalanceMetricCollector(MONSTERS)
  const maximumSteps = 6_000

  collector.sample(runner.getSnapshot())
  for (let step = 0; step < maximumSteps; step += 1) {
    runner.advance(BATTLE_CONFIG.fixedStepSeconds)
    const snapshot = runner.getSnapshot()
    collector.sample(snapshot)
    if (snapshot.phase === 'finished') {
      return collector.finish(snapshot)
    }
  }

  throw new Error('Swarm balance scenario did not finish')
}

test('higher fireball levels visibly improve the authored swarm indicators', () => {
  const levelOne = measure(1)
  const levelThree = measure(3)

  assert.ok(levelOne.mookClearTimeSeconds !== null)
  assert.ok(levelThree.mookClearTimeSeconds !== null)
  assert.ok(
    levelThree.mookClearTimeSeconds
      < levelOne.mookClearTimeSeconds,
  )
  assert.ok(
    levelThree.averageLivingEnemyPositionX
      > levelOne.averageLivingEnemyPositionX,
  )
  assert.ok(
    levelThree.maximumLivingEnemyCount
      <= levelOne.maximumLivingEnemyCount,
  )
  assert.ok(
    levelThree.remainingOutpostDurability
      >= levelOne.remainingOutpostDurability,
  )
})

test('the blast-control branch directly holds a durable clustered wave', () => {
  const beforeBranch = measure(4, null, 120)
  const blastControlBranch = measure(8, 'C', 120)

  assert.ok(beforeBranch.mookClearTimeSeconds !== null)
  assert.ok(blastControlBranch.mookClearTimeSeconds !== null)
  assert.ok(
    blastControlBranch.averageLivingEnemyPositionX
      > beforeBranch.averageLivingEnemyPositionX,
    JSON.stringify({ beforeBranch, blastControlBranch }),
  )
  assert.ok(
    blastControlBranch.remainingOutpostDurability
      >= beforeBranch.remainingOutpostDurability,
  )
})
