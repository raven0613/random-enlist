import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CHARACTER_RARITY_SYSTEM_CONFIG,
} from '../../src/configs/character/characterRarities.ts'
import {
  CHARACTER_ALLOCATABLE_STATS,
  PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
} from '../../src/configs/character/characterStats.ts'
import {
  FORMATION_CONFIG,
} from '../../src/configs/combat/formationConfig.ts'
import {
  calculateCharacterStatInvestment,
} from '../../src/service/character/stats/characterStatAllocation.ts'
import {
  createRosterCharacter,
} from '../fixtures/createRosterCharacter.ts'
import {
  createTestRoundStore,
} from './roundStoreTestFactory.ts'

function prepareFullChampionFormation(
  store: ReturnType<typeof createTestRoundStore>,
): void {
  const roster = Array.from(
    {
      length: FORMATION_CONFIG.maxPlayerFormationSize,
    },
    (_, index) => ({
      ...createRosterCharacter(`champion-${index + 1}`, {
        activeSkillProgress: {
          level: index + 1,
          experience: 0,
          branch: index === 4 ? 'A' : null,
        },
      }),
      stats: {
        health: 112,
        attack: 12,
        defense: 6,
        attacksPerSecond: 0.9,
        movementSpeed: PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
      },
    }),
  )
  const formation = {
    ...store.getState().currentFormation,
    name: '我最自豪的五人',
    slots: store.getState().currentFormation.slots.map(
      (slot, index) => ({
        ...slot,
        characterId: roster[index]?.id ?? null,
      }),
    ),
  }

  store.setState({
    roster,
    currentFormation: formation,
    isFinalMissionCompleted: true,
  })
}

test('keeps the champion arena locked until the final mission is completed', () => {
  const store = createTestRoundStore()

  assert.deepEqual(
    store.getState().startChampionChallenge(),
    {
      ok: false,
      reason: 'battle_unavailable',
    },
  )
})

test('rejects a champion challenge until the current formation has five legal members', () => {
  const store = createTestRoundStore()
  const championBefore = store.getState().champion

  store.setState({
    isFinalMissionCompleted: true,
  })

  assert.deepEqual(
    store.getState().startChampionChallenge(),
    {
      ok: false,
      reason: 'formation_incomplete',
    },
  )
  assert.equal(store.getState().battleStatus, 'preparing')
  assert.equal(store.getState().battleSession, null)
  assert.equal(store.getState().champion, championBefore)
})

test('keeps one opponent all round and promotes only the last successful snapshot on reset', () => {
  const store = createTestRoundStore()

  prepareFullChampionFormation(store)
  const originalChampion = store.getState().champion
  const initialRoster = store.getState().roster

  assert.deepEqual(
    store.getState().startChampionChallenge(),
    {
      ok: true,
    },
  )
  const firstSession = store.getState().battleSession

  assert.equal(store.getState().battleStatus, 'fighting')
  assert.equal(firstSession?.kind, 'champion')
  assert.equal(firstSession?.setup.teams.player.length, 5)

  store.getState().finishBattle('player_defeat')

  assert.equal(store.getState().champion, originalChampion)
  assert.equal(store.getState().nextChampionCandidate, null)
  store.getState().returnToBattlePreparation()

  assert.deepEqual(
    store.getState().startChampionChallenge(),
    {
      ok: true,
    },
  )
  const winningSession = store.getState().battleSession

  assert.equal(winningSession?.kind, 'champion')
  assert.equal(
    winningSession?.kind === 'champion'
      ? winningSession.challenger.id
      : null,
    firstSession?.kind === 'champion'
      ? firstSession.challenger.id
      : null,
  )
  store.setState({
    roster: initialRoster.map((character) => ({
      ...character,
      name: `戰鬥後修改-${character.name}`,
      activeSkillProgress: {
        ...character.activeSkillProgress,
        level: 1,
      },
    })),
  })
  store.getState().finishBattle('player_victory')

  const firstCandidate =
    store.getState().nextChampionCandidate

  assert.equal(store.getState().champion, originalChampion)
  assert.ok(firstCandidate)
  assert.equal(firstCandidate.name, '我最自豪的五人')
  assert.deepEqual(
    firstCandidate.members.map(({ name }) => name),
    winningSession?.kind === 'champion'
      ? winningSession.challenger.members.map(({ name }) => name)
      : [],
  )
  assert.deepEqual(
    firstCandidate.members.map(
      ({ activeSkillLevel }) => activeSkillLevel,
    ),
    [1, 2, 3, 4, 5],
  )

  for (const member of firstCandidate.members) {
    assert.equal(
      calculateCharacterStatInvestment(
        member.stats,
        CHARACTER_ALLOCATABLE_STATS,
      ).total,
      CHARACTER_RARITY_SYSTEM_CONFIG.standardStatBudget,
    )
  }

  store.getState().returnToBattlePreparation()
  store.setState({
    currentFormation: {
      ...store.getState().currentFormation,
      name: '最後一次獲勝隊伍',
    },
  })

  assert.deepEqual(
    store.getState().startChampionChallenge(),
    {
      ok: true,
    },
  )
  const laterSession = store.getState().battleSession

  assert.equal(laterSession?.kind, 'champion')
  assert.deepEqual(
    laterSession?.setup.teams.enemy.map(({ sourceId }) => sourceId),
    firstSession?.setup.teams.enemy.map(({ sourceId }) => sourceId),
  )

  store.getState().finishBattle('player_defeat')

  assert.equal(store.getState().champion, originalChampion)
  assert.equal(
    store.getState().nextChampionCandidate,
    firstCandidate,
  )
  store.getState().returnToBattlePreparation()

  assert.deepEqual(
    store.getState().startChampionChallenge(),
    {
      ok: true,
    },
  )
  const finalWinningSession = store.getState().battleSession

  store.getState().finishBattle('player_victory')

  const finalCandidate =
    store.getState().nextChampionCandidate

  assert.equal(store.getState().champion, originalChampion)
  assert.ok(finalCandidate)
  assert.notEqual(finalCandidate.id, firstCandidate.id)
  assert.equal(finalCandidate.name, '最後一次獲勝隊伍')
  assert.deepEqual(
    finalCandidate.members.map(({ name }) => name),
    finalWinningSession?.kind === 'champion'
      ? finalWinningSession.challenger.members.map(
          ({ name }) => name,
        )
      : [],
  )

  store.getState().resetRound()

  assert.deepEqual(store.getState().champion, finalCandidate)
  assert.equal(store.getState().champion.roundsDefended, 0)
  assert.equal(store.getState().nextChampionCandidate, null)
  assert.equal(store.getState().battleSession, null)
})

test('increments the incumbent reign when a round ends without a winning candidate', () => {
  const store = createTestRoundStore()
  const originalChampion = store.getState().champion

  store.getState().resetRound()

  assert.equal(
    store.getState().champion.id,
    originalChampion.id,
  )
  assert.equal(
    store.getState().champion.roundsDefended,
    originalChampion.roundsDefended + 1,
  )
  assert.equal(store.getState().nextChampionCandidate, null)
})
