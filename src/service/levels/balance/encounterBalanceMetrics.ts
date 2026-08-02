import type {
  MonsterConfig,
} from '../../../configs/combat/monsters.ts'
import type {
  BattleState,
} from '../../combat/battle/combatTypes.ts'

export interface EncounterBalanceMetrics {
  readonly mookClearTimeSeconds: number | null
  readonly averageLivingEnemyPositionX: number
  readonly maximumLivingEnemyCount: number
  readonly minimumOutpostDurability: number
  readonly remainingOutpostDurability: number
}

export interface EncounterBalanceMetricCollector {
  readonly sample: (snapshot: BattleState) => void
  readonly finish: (snapshot: BattleState) => EncounterBalanceMetrics
}

export function createEncounterBalanceMetricCollector(
  monsters: readonly MonsterConfig[],
): EncounterBalanceMetricCollector {
  const mookIds = new Set(
    monsters
      .filter(({ growthProfile }) => growthProfile === 'mook')
      .map(({ id }) => id),
  )
  let livingEnemyPositionTotal = 0
  let livingEnemySampleCount = 0
  let maximumLivingEnemyCount = 0
  let minimumOutpostDurability = Number.POSITIVE_INFINITY
  let lastMookAliveTimeSeconds: number | null = null

  return {
    sample(snapshot) {
      const livingEnemies = snapshot.combatants.filter(
        ({ isAlive, teamId }) => isAlive && teamId === 'enemy',
      )

      maximumLivingEnemyCount = Math.max(
        maximumLivingEnemyCount,
        livingEnemies.length,
      )
      for (const enemy of livingEnemies) {
        livingEnemyPositionTotal += enemy.positionX
        livingEnemySampleCount += 1
      }

      if (livingEnemies.some(({ sourceId }) => mookIds.has(sourceId))) {
        lastMookAliveTimeSeconds = snapshot.simulationTimeSeconds
      }

      if (snapshot.scenario.type === 'defense') {
        minimumOutpostDurability = Math.min(
          minimumOutpostDurability,
          snapshot.scenario.outpost.currentDurability,
        )
      }
    },
    finish(snapshot) {
      if (snapshot.scenario.type !== 'defense') {
        throw new Error(
          `Encounter ${snapshot.encounterId} balance metrics require a defense battle`,
        )
      }

      return {
        mookClearTimeSeconds: lastMookAliveTimeSeconds,
        averageLivingEnemyPositionX:
          livingEnemySampleCount === 0
            ? 0
            : livingEnemyPositionTotal / livingEnemySampleCount,
        maximumLivingEnemyCount,
        minimumOutpostDurability:
          Number.isFinite(minimumOutpostDurability)
            ? minimumOutpostDurability
            : snapshot.scenario.outpost.currentDurability,
        remainingOutpostDurability:
          snapshot.scenario.outpost.currentDurability,
      }
    },
  }
}
