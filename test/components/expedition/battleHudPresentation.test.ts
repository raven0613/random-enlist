import assert from 'node:assert/strict'
import test from 'node:test'
import {
  COMBAT_HUD_CONFIG,
} from '../../../src/configs/combat/combatHud.ts'
import {
  appendBattleLogEntries,
  calculateNextBattleLogVisibleCount,
  createBattleHudSnapshot,
  getVisibleBattleLogEntries,
} from '../../../src/components/expedition/battle/battleHudPresentation.ts'
import {
  createBattleLogEntries,
} from '../../../src/components/expedition/battle/createBattleLogEntries.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  MONSTERS,
} from '../../../src/configs/combat/monsters.ts'
import {
  advanceBattleStep,
} from '../../../src/service/combat/battle/advanceBattleStep.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import type {
  BattleDamageEvent,
  BattleEvent,
} from '../../../src/service/combat/battle/combatTypes.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from '../../service/combat/battleTestFixtures.ts'

function createPresentationState() {
  const state = createBattleState(
    createBattleSetup(
      [
        createCombatantSetup({
          instanceId: 'player:ada',
          displayName: '艾妲',
          portraitId: 'ember',
          rarity: 'SSR',
        }),
        createCombatantSetup({
          instanceId: 'player:milo',
          displayName: '米洛',
          portraitId: 'tide',
        }),
      ],
      [createCombatantSetup({
        instanceId: 'enemy:slime',
        displayName: '苔原史萊姆',
        teamId: 'enemy',
      })],
    ),
    BATTLE_CONFIG,
  )

  return {
    ...state,
    combatants: state.combatants.map((combatant) => {
      if (combatant.instanceId === 'player:ada') {
        return {
          ...combatant,
          currentHealth: combatant.stats.health / 2,
          activeSkillProgress: 0.6,
        }
      }

      if (combatant.instanceId === 'player:milo') {
        return {
          ...combatant,
          currentHealth: 0,
          isAlive: false,
        }
      }

      return combatant
    }),
  }
}

function createDamageEvent(
  overrides: Partial<BattleDamageEvent> = {},
): BattleDamageEvent {
  return {
    type: 'damage',
    actionId: 'damage:1',
    sourceId: 'enemy:slime',
    targetId: 'player:ada',
    kind: 'active_skill',
    rawDamage: 26,
    finalDamage: 26,
    shieldAbsorbed: 6,
    actualHealthDamage: 20,
    defeated: true,
    damage: 26,
    damageSource: {
      type: 'active_skill',
      activeSkillId: 'explosive_fireball',
    },
    ...overrides,
  }
}

test('provides valid combat HUD limits and update timing', () => {
  assert.ok(
    Object.values(COMBAT_HUD_CONFIG).every(
      (value) => Number.isFinite(value) && value > 0,
    ),
  )
  assert.ok(
    Number.isInteger(COMBAT_HUD_CONFIG.initialVisibleLogEntries),
  )
  assert.ok(
    Number.isInteger(COMBAT_HUD_CONFIG.earlierLogEntriesPageSize),
  )
})

test('creates stable player cards and retains defeated members', () => {
  const snapshot = createBattleHudSnapshot(
    createPresentationState(),
  )

  assert.deepEqual(
    snapshot.partyMembers.map((member) => member.instanceId),
    ['player:ada', 'player:milo'],
  )
  assert.equal(snapshot.partyMembers[0]?.portraitId, 'ember')
  assert.equal(snapshot.partyMembers[0]?.rarity, 'SSR')
  assert.equal(snapshot.partyMembers[0]?.healthRatio, 0.5)
  assert.equal(snapshot.partyMembers[0]?.skillRatio, 0.6)
  assert.equal(snapshot.partyMembers[1]?.currentHealth, 0)
  assert.equal(snapshot.partyMembers[1]?.isAlive, false)
  assert.equal(snapshot.combatants.length, 3)
  assert.deepEqual(snapshot.scenario, { type: 'arena' })
})

test('presents defense durability, wave timing, and grouped next-wave enemies', () => {
  const advancingMonster = MONSTERS.find(
    ({ id }) => id === 'moss_slime',
  )
  const rangedMonster = MONSTERS.find(
    ({ id }) => id === 'ruin_archer',
  )
  const breakthroughMonster = MONSTERS.find(
    ({ id }) => id === 'grave_sneak',
  )
  assert.ok(advancingMonster)
  assert.ok(rangedMonster)
  assert.ok(breakthroughMonster)
  const player = createCombatantSetup({ instanceId: 'player' })
  const firstWaveEnemy = createCombatantSetup({
    instanceId: 'enemy:slime:1',
    displayName: '苔原史萊姆',
    teamId: 'enemy',
    defenseProfile: advancingMonster.defenseProfile,
  })
  const secondWaveEnemy = createCombatantSetup({
    instanceId: 'enemy:archer',
    displayName: '遺跡弓手',
    teamId: 'enemy',
    defenseProfile: rangedMonster.defenseProfile,
  })
  const breakthroughEnemy = createCombatantSetup({
    instanceId: 'enemy:sneak',
    displayName: '墓穴鬼祟者',
    teamId: 'enemy',
    defenseProfile: breakthroughMonster.defenseProfile,
  })
  const secondWaveArrivalSeconds = 10
  const state = createBattleState({
    encounterId: 'hud-defense',
    scenario: {
      type: 'defense',
      outpostMaximumDurability:
        BATTLE_CONFIG.defenseOutpostBaseDurability,
      waves: [
        {
          id: 'opening',
          arrivalTimeSeconds: 0,
          combatants: [
            firstWaveEnemy,
            { ...firstWaveEnemy, instanceId: 'enemy:slime:2' },
          ],
        },
        {
          id: 'reinforcement',
          arrivalTimeSeconds: secondWaveArrivalSeconds,
          combatants: [secondWaveEnemy, breakthroughEnemy],
        },
      ],
    },
    teams: { player: [player], enemy: [] },
  }, BATTLE_CONFIG)
  const beforeFirstWave = createBattleHudSnapshot(state)

  assert.equal(beforeFirstWave.scenario.type, 'defense')
  if (beforeFirstWave.scenario.type !== 'defense') return
  assert.equal(beforeFirstWave.scenario.currentWaveNumber, 1)
  assert.equal(beforeFirstWave.scenario.totalWaves, 2)
  assert.equal(beforeFirstWave.scenario.nextWaveSeconds, 0)
  assert.deepEqual(beforeFirstWave.scenario.nextWaveEnemies, [{
    displayName: '苔原史萊姆',
    count: 2,
    traits: ['推進'],
  }])
  assert.equal(
    beforeFirstWave.scenario.outpostCurrentDurability,
    BATTLE_CONFIG.defenseOutpostBaseDurability,
  )

  const afterFirstWave = createBattleHudSnapshot(
    advanceBattleStep(state, BATTLE_CONFIG).state,
  )
  assert.equal(afterFirstWave.scenario.type, 'defense')
  if (afterFirstWave.scenario.type !== 'defense') return
  assert.equal(afterFirstWave.scenario.currentWaveNumber, 1)
  assert.ok(afterFirstWave.scenario.nextWaveSeconds !== null)
  assert.ok(afterFirstWave.scenario.nextWaveSeconds > 0)
  assert.ok(
    afterFirstWave.scenario.nextWaveSeconds
      <= secondWaveArrivalSeconds,
  )
  assert.deepEqual(afterFirstWave.scenario.nextWaveEnemies, [{
    displayName: '遺跡弓手',
    count: 1,
    traits: ['遠程'],
  }, {
    displayName: '墓穴鬼祟者',
    count: 1,
    traits: ['推進', '突破'],
  }])
})

test('formats active skill damage, shield absorption, and lethal emphasis once', () => {
  const entries = createBattleLogEntries({
    combatants: createPresentationState().combatants,
    events: [createDamageEvent()],
    startingSequence: 1,
  })

  assert.equal(entries.length, 1)
  assert.match(entries[0]?.text ?? '', /敵方苔原史萊姆/)
  assert.match(entries[0]?.text ?? '', /爆裂火球/)
  assert.match(entries[0]?.text ?? '', /20 點致死傷害/)
  assert.match(entries[0]?.text ?? '', /護盾吸收 6/)
  assert.equal(entries[0]?.isLethal, true)
})

test('describes fully absorbed damage without reporting zero health damage', () => {
  const entries = createBattleLogEntries({
    combatants: createPresentationState().combatants,
    events: [createDamageEvent({
      actualHealthDamage: 0,
      defeated: false,
      shieldAbsorbed: 26,
    })],
    startingSequence: 1,
  })

  assert.equal(entries.length, 1)
  assert.match(entries[0]?.text ?? '', /護盾吸收 26 點傷害/)
  assert.doesNotMatch(entries[0]?.text ?? '', /造成 0 點傷害/)
})

test('formats actual healing and applied shields from their configured sources', () => {
  const events: readonly BattleEvent[] = [
    {
      type: 'healing',
      sourceId: 'player:milo',
      targetId: 'player:ada',
      amount: 14,
      effectSource: {
        type: 'active_skill',
        activeSkillId: 'emergency_heal',
      },
    },
    {
      type: 'shield_applied',
      sourceId: 'player:milo',
      targetId: 'player:ada',
      statusId: 'rescue_instinct_shield',
      amount: 20,
      effectSource: {
        type: 'passive_ability',
        passiveAbilityId: 'rescue_instinct',
      },
    },
  ]
  const entries = createBattleLogEntries({
    combatants: createPresentationState().combatants,
    events,
    startingSequence: 4,
  })

  assert.equal(entries.length, 2)
  assert.match(entries[0]?.text ?? '', /緊急治療/)
  assert.match(entries[0]?.text ?? '', /恢復 14 點生命/)
  assert.match(entries[1]?.text ?? '', /救援本能/)
  assert.match(entries[1]?.text ?? '', /獲得 20 點護盾/)
  assert.deepEqual(
    entries.map(({ id }) => id),
    ['battle-log:4', 'battle-log:5'],
  )
})

test('ignores action-only events and retains the complete battle log', () => {
  const entries = createBattleLogEntries({
    combatants: createPresentationState().combatants,
    events: [{
      type: 'active_skill_started',
      casterId: 'enemy:slime',
      targetId: 'player:ada',
      skillId: 'explosive_fireball',
    }],
    startingSequence: 1,
  })
  const existingEntries = Array.from(
    {
      length: COMBAT_HUD_CONFIG.initialVisibleLogEntries,
    },
    (_, index) => ({
      id: `existing:${index}`,
      text: `既有戰報 ${index}`,
      isLethal: false,
      kind: 'damage' as const,
    }),
  )
  const appended = appendBattleLogEntries(
    existingEntries,
    [{
      id: 'latest',
      text: '最新戰報',
      isLethal: false,
      kind: 'healing',
    }],
  )

  assert.deepEqual(entries, [])
  assert.equal(
    appended.length,
    COMBAT_HUD_CONFIG.initialVisibleLogEntries + 1,
  )
  assert.equal(appended[0]?.id, 'existing:0')
  assert.equal(appended.at(-1)?.id, 'latest')
})

test('formats wave and outpost events as one system entry each', () => {
  const events: readonly BattleEvent[] = [
    {
      type: 'wave_started',
      waveId: 'opening',
      waveNumber: 1,
      totalWaves: 3,
    },
    {
      type: 'outpost_attack_started',
      attackerId: 'enemy:slime',
    },
    {
      type: 'outpost_attack_cancelled',
      attackerId: 'enemy:slime',
    },
    {
      type: 'outpost_damaged',
      attackerId: 'enemy:slime',
      damage: BATTLE_CONFIG.defenseOutpostDamagePerAttack,
      remainingDurability:
        BATTLE_CONFIG.defenseOutpostBaseDurability
        - BATTLE_CONFIG.defenseOutpostDamagePerAttack,
    },
    {
      type: 'outpost_attack_completed',
      attackerId: 'enemy:slime',
    },
  ]
  const entries = createBattleLogEntries({
    combatants: createPresentationState().combatants,
    events,
    startingSequence: 8,
  })

  assert.equal(entries.length, events.length)
  assert.ok(entries.every(({ kind }) => kind === 'system'))
  assert.match(entries[0]?.text ?? '', /第 1／3 波/)
  assert.match(entries[1]?.text ?? '', /開始攻擊據點/)
  assert.match(entries[2]?.text ?? '', /中止據點攻擊/)
  assert.match(entries[3]?.text ?? '', /據點耐久/)
  assert.match(entries[4]?.text ?? '', /完成據點攻擊/)
})

test('shows recent battle logs first and reveals earlier entries by page', () => {
  const entries = Array.from(
    {
      length:
        COMBAT_HUD_CONFIG.initialVisibleLogEntries
        + COMBAT_HUD_CONFIG.earlierLogEntriesPageSize
        + 1,
    },
    (_, index) => ({
      id: `entry:${index}`,
      text: `戰報 ${index}`,
      isLethal: false,
      kind: 'damage' as const,
    }),
  )
  const initialVisibleEntries = getVisibleBattleLogEntries(
    entries,
    COMBAT_HUD_CONFIG.initialVisibleLogEntries,
  )
  const expandedVisibleCount =
    calculateNextBattleLogVisibleCount(
      COMBAT_HUD_CONFIG.initialVisibleLogEntries,
      entries.length,
      COMBAT_HUD_CONFIG.earlierLogEntriesPageSize,
    )
  const expandedVisibleEntries = getVisibleBattleLogEntries(
    entries,
    expandedVisibleCount,
  )

  assert.equal(
    initialVisibleEntries.length,
    COMBAT_HUD_CONFIG.initialVisibleLogEntries,
  )
  assert.equal(
    initialVisibleEntries[0]?.id,
    `entry:${
      entries.length
      - COMBAT_HUD_CONFIG.initialVisibleLogEntries
    }`,
  )
  assert.equal(
    expandedVisibleEntries.length,
    expandedVisibleCount,
  )
  assert.equal(
    calculateNextBattleLogVisibleCount(
      expandedVisibleCount,
      entries.length,
      COMBAT_HUD_CONFIG.earlierLogEntriesPageSize,
    ),
    entries.length,
  )
  assert.equal(expandedVisibleEntries.at(-1)?.id, entries.at(-1)?.id)
  assert.deepEqual(getVisibleBattleLogEntries(entries, 0), [])
})
