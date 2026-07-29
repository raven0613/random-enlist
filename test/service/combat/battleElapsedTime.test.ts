import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  BattleRunner,
} from '../../../src/service/combat/battle/BattleRunner.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

test('background catch-up preserves all elapsed time and event order', () => {
  const setup = createBattleSetup(
    [createCombatantSetup({ instanceId: 'player' })],
    [createCombatantSetup({
      instanceId: 'enemy',
      teamId: 'enemy',
    })],
  )
  const catchUpRunner = new BattleRunner(setup, BATTLE_CONFIG)
  const incrementalRunner = new BattleRunner(setup, BATTLE_CONFIG)
  const elapsedSeconds =
    BATTLE_CONFIG.maximumAdvanceSecondsPerTick * 3
    + BATTLE_CONFIG.fixedStepSeconds
  const catchUpEvents =
    catchUpRunner.advanceElapsedTime(elapsedSeconds)
  const incrementalEvents = []
  let remainingSeconds = elapsedSeconds

  while (remainingSeconds > 0) {
    const batchSeconds = Math.min(
      remainingSeconds,
      BATTLE_CONFIG.maximumAdvanceSecondsPerTick,
    )

    incrementalEvents.push(
      ...incrementalRunner.advance(batchSeconds),
    )
    remainingSeconds -= batchSeconds
  }

  assert.deepEqual(
    catchUpRunner.getSnapshot(),
    incrementalRunner.getSnapshot(),
  )
  assert.deepEqual(catchUpEvents, incrementalEvents)
  assert.ok(
    catchUpRunner.getSnapshot().simulationTimeSeconds
    > BATTLE_CONFIG.maximumAdvanceSecondsPerTick,
  )
})

test('background catch-up stops after the current battle finishes', () => {
  const runner = new BattleRunner(
    createBattleSetup(
      [createCombatantSetup({
        instanceId: 'player',
        positionX: BATTLE_CONFIG.playerDeploymentMaximumX,
        stats: {
          attack: BATTLE_CONFIG.defenseScale * 100,
          attacksPerSecond:
            1 / BATTLE_CONFIG.fixedStepSeconds,
        },
      })],
      [createCombatantSetup({
        instanceId: 'enemy',
        teamId: 'enemy',
        positionX:
          BATTLE_CONFIG.playerDeploymentMaximumX
          + BATTLE_CONFIG.defaultPlayerUnitWidth,
        stats: {
          health: BATTLE_CONFIG.minimumDamage,
        },
      })],
    ),
    BATTLE_CONFIG,
  )
  const elapsedSeconds =
    BATTLE_CONFIG.settlementMaximumSeconds * 10
  const events = runner.advanceElapsedTime(elapsedSeconds)
  const snapshot = runner.getSnapshot()

  assert.equal(snapshot.phase, 'finished')
  assert.ok(snapshot.simulationTimeSeconds < elapsedSeconds)
  assert.ok(events.some((event) => event.type === 'battle_finished'))
})
