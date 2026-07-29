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
