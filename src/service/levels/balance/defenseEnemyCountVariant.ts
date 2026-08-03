import type {
  BattleCombatantSetup,
  BattleSetup,
  BattleWaveSetup,
} from '../../combat/battle/combatTypes.ts'

interface CreateAddedEnemyInput {
  readonly addedEnemyIndex: number
  readonly wave: BattleWaveSetup
}

interface CreateDefenseEnemyCountVariantInput {
  readonly createAddedEnemy: (
    input: CreateAddedEnemyInput,
  ) => BattleCombatantSetup
  readonly setup: BattleSetup
  readonly targetEnemyCount: number
}

export function createDefenseEnemyCountVariant({
  createAddedEnemy,
  setup,
  targetEnemyCount,
}: CreateDefenseEnemyCountVariantInput): BattleSetup {
  if (setup.scenario.type !== 'defense') {
    throw new Error(
      `Battle ${setup.encounterId} cannot create a defense enemy-count variant from an arena setup`,
    )
  }

  if (
    !Number.isInteger(targetEnemyCount)
    || targetEnemyCount < 0
  ) {
    throw new Error(
      `Battle ${setup.encounterId} received invalid target enemy count ${targetEnemyCount}`,
    )
  }

  let pressureWaveIndex = -1
  let pressureWaveEnemyCount = -1

  for (
    let waveIndex = 0;
    waveIndex < setup.scenario.waves.length;
    waveIndex += 1
  ) {
    const wave = setup.scenario.waves[waveIndex]

    if (
      wave
      && wave.combatants.length >= pressureWaveEnemyCount
    ) {
      pressureWaveIndex = waveIndex
      pressureWaveEnemyCount = wave.combatants.length
    }
  }

  if (
    pressureWaveIndex < 0
    || pressureWaveEnemyCount >= targetEnemyCount
  ) {
    return setup
  }

  return {
    ...setup,
    scenario: {
      ...setup.scenario,
      waves: setup.scenario.waves.map((wave, waveIndex) => {
        if (waveIndex !== pressureWaveIndex) {
          return wave
        }

        const addedEnemyCount =
          targetEnemyCount - wave.combatants.length

        return {
          ...wave,
          combatants: [
            ...wave.combatants,
            ...Array.from(
              { length: addedEnemyCount },
              (_, addedEnemyIndex) =>
                createAddedEnemy({
                  addedEnemyIndex,
                  wave,
                }),
            ),
          ],
        }
      }),
    },
  }
}
