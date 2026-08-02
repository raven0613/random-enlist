import type {
  MonsterChallengeRole,
  MonsterId,
} from '../../combat/monsters.ts'
import type {
  EncounterSlotConfig,
  LevelEncounterTemplate,
} from '../../../service/levels/levelTypes.ts'

const OPTIONAL_SLOT_INCLUSION_CHANCE = 0.5

function getDefaultWaveIntervalSeconds(waveCount: number): number {
  if (waveCount <= 2) {
    return 10
  }

  return waveCount === 3 ? 9 : 8
}

export interface AuthoredEncounterEnemy {
  readonly monsterIds: readonly MonsterId[]
  readonly rank?: EncounterSlotConfig['rank']
  readonly required?: boolean
}

export type AuthoredEncounterEntry =
  | MonsterId
  | AuthoredEncounterEnemy

function normalizeEnemy(
  enemy: AuthoredEncounterEntry,
): AuthoredEncounterEnemy {
  return typeof enemy === 'string'
    ? { monsterIds: [enemy] }
    : enemy
}

function createSlot(
  enemy: AuthoredEncounterEntry,
  index: number,
  enemyCount: number,
): EncounterSlotConfig {
  const normalized = normalizeEnemy(enemy)
  const required = normalized.required ?? true

  return {
    id: `slot-${index + 1}`,
    monsterIds: normalized.monsterIds,
    positionRatio: Number(
      ((index + 1) / (enemyCount + 1)).toFixed(3),
    ),
    required,
    inclusionChance:
      required ? 1 : OPTIONAL_SLOT_INCLUSION_CHANCE,
    rank: normalized.rank ?? 'ordinary',
  }
}

export function elite(monsterId: MonsterId): AuthoredEncounterEnemy {
  return { monsterIds: [monsterId], rank: 'elite' }
}

export function boss(monsterId: MonsterId): AuthoredEncounterEnemy {
  return { monsterIds: [monsterId], rank: 'boss' }
}

export function guard(monsterId: MonsterId): AuthoredEncounterEnemy {
  return { monsterIds: [monsterId], rank: 'boss_guard' }
}

export function optionalMook(
  ...monsterIds: readonly MonsterId[]
): AuthoredEncounterEnemy {
  return { monsterIds, required: false }
}

export function createStageEncounter({
  challengeTags,
  displayName,
  id,
  waveIntervalSeconds,
  waves,
}: {
  readonly challengeTags: readonly MonsterChallengeRole[]
  readonly displayName: string
  readonly id: string
  readonly waveIntervalSeconds?: number
  readonly waves: readonly (readonly AuthoredEncounterEntry[])[]
}): LevelEncounterTemplate {
  const resolvedWaveIntervalSeconds =
    waveIntervalSeconds
    ?? getDefaultWaveIntervalSeconds(waves.length)

  return {
    id,
    displayName,
    challengeTags,
    waves: waves.map((enemies, waveIndex) => ({
      id: `wave-${waveIndex + 1}`,
      arrivalTimeSeconds:
        waveIndex * resolvedWaveIntervalSeconds,
      slots: enemies.map((enemy, enemyIndex) =>
        createSlot(enemy, enemyIndex, enemies.length)
      ),
    })),
  }
}
