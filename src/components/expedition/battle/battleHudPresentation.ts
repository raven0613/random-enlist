import type {
  CharacterPortraitId,
} from '../../../configs/character/characterPortraits.ts'
import type {
  CharacterRarityId,
} from '../../../configs/character/characterRarities.ts'
import type {
  BattleCombatantSetup,
  BattleEvent,
  BattleState,
  BattleTeamId,
} from '../../../service/combat/battle/combatTypes.ts'
import {
  BATTLE_CONFIG,
} from '../../../configs/combat/battleConfig.ts'

export interface BattleHudCombatant {
  readonly displayName: string
  readonly instanceId: string
  readonly teamId: BattleTeamId
}

export interface BattlePartyMemberPresentation {
  readonly currentHealth: number
  readonly displayName: string
  readonly healthRatio: number
  readonly instanceId: string
  readonly isAlive: boolean
  readonly maximumHealth: number
  readonly portraitId: CharacterPortraitId | null
  readonly rarity: CharacterRarityId | null
  readonly skillRatio: number
}

export interface BattleHudSnapshot {
  readonly combatants: readonly BattleHudCombatant[]
  readonly partyMembers:
    readonly BattlePartyMemberPresentation[]
  readonly scenario: BattleHudScenarioPresentation
}

export interface BattleNextWaveEnemyPresentation {
  readonly displayName: string
  readonly count: number
  readonly traits: readonly string[]
}

export type BattleHudScenarioPresentation =
  | { readonly type: 'arena' }
  | {
      readonly type: 'defense'
      readonly currentWaveNumber: number
      readonly totalWaves: number
      readonly nextWaveSeconds: number | null
      readonly nextWaveEnemies:
        readonly BattleNextWaveEnemyPresentation[]
      readonly outpostCurrentDurability: number
      readonly outpostMaximumDurability: number
    }

export interface BattlePresentationUpdate
  extends BattleHudSnapshot {
  readonly events: readonly BattleEvent[]
}

export type BattleLogEntryKind =
  | 'damage'
  | 'healing'
  | 'shield'
  | 'system'

export interface BattleLogEntry {
  readonly id: string
  readonly isLethal: boolean
  readonly kind: BattleLogEntryKind
  readonly text: string
}

function clampRatio(value: number): number {
  return Math.min(1, Math.max(0, value))
}

function getEnemyPreviewTraits(
  combatant: BattleCombatantSetup,
): readonly string[] {
  if (!combatant.defenseProfile) {
    return []
  }

  const roleLabel = combatant.defenseProfile.role === 'ranged'
    ? '遠程'
    : combatant.defenseProfile.role === 'support'
      ? '支援'
      : '推進'
  const traits = [roleLabel]

  if (combatant.defenseProfile.breakthroughCount > 0) {
    traits.push('突破')
  }

  if (combatant.defenseProfile.tauntImmune) {
    traits.push('嘲諷免疫')
  }

  return traits
}

function groupWaveEnemies(
  state: BattleState,
): readonly BattleNextWaveEnemyPresentation[] {
  if (state.scenario.type !== 'defense') {
    return []
  }

  const wave = state.scenario.waves[
    state.scenario.nextWaveIndex
  ]

  if (!wave) {
    return []
  }

  const previewsByName = new Map<
    string,
    BattleNextWaveEnemyPresentation
  >()

  for (const combatant of wave.combatants) {
    const existing = previewsByName.get(combatant.displayName)

    previewsByName.set(combatant.displayName, {
      count: (existing?.count ?? 0) + 1,
      displayName: combatant.displayName,
      traits: existing?.traits ?? getEnemyPreviewTraits(combatant),
    })
  }

  return [...previewsByName.values()]
}

function createScenarioPresentation(
  state: BattleState,
): BattleHudScenarioPresentation {
  if (state.scenario.type === 'arena') {
    return { type: 'arena' }
  }

  const totalWaves = state.scenario.waves.length
  const nextWave = state.scenario.waves[
    state.scenario.nextWaveIndex
  ]
  const earlyArrivalTime =
    state.scenario.enemyClearStartedAtSeconds === null
      ? Number.POSITIVE_INFINITY
      : state.scenario.enemyClearStartedAtSeconds
        + BATTLE_CONFIG.defenseWaveEarlyArrivalDelaySeconds
  const nextWaveSeconds = nextWave
    ? Math.max(
        0,
        Math.min(
          nextWave.arrivalTimeSeconds,
          earlyArrivalTime,
        ) - state.simulationTimeSeconds,
      )
    : null

  return {
    type: 'defense',
    currentWaveNumber: Math.min(
      totalWaves,
      Math.max(1, state.scenario.nextWaveIndex),
    ),
    totalWaves,
    nextWaveSeconds,
    nextWaveEnemies: groupWaveEnemies(state),
    outpostCurrentDurability:
      state.scenario.outpost.currentDurability,
    outpostMaximumDurability:
      state.scenario.outpost.maximumDurability,
  }
}

export function createBattleHudSnapshot(
  state: BattleState,
): BattleHudSnapshot {
  return {
    combatants: state.combatants.map((combatant) => ({
      displayName: combatant.displayName,
      instanceId: combatant.instanceId,
      teamId: combatant.teamId,
    })),
    partyMembers: state.combatants.flatMap((combatant) => {
      if (combatant.teamId !== 'player') {
        return []
      }

      return [{
        currentHealth: combatant.currentHealth,
        displayName: combatant.displayName,
        healthRatio:
          combatant.stats.health > 0
            ? clampRatio(
                combatant.currentHealth
                  / combatant.stats.health,
              )
            : 0,
        instanceId: combatant.instanceId,
        isAlive: combatant.isAlive,
        maximumHealth: combatant.stats.health,
        portraitId: combatant.portraitId,
        rarity: combatant.rarity,
        skillRatio: clampRatio(
          combatant.activeSkillProgress,
        ),
      }]
    }),
    scenario: createScenarioPresentation(state),
  }
}

export function appendBattleLogEntries(
  existingEntries: readonly BattleLogEntry[],
  newEntries: readonly BattleLogEntry[],
): readonly BattleLogEntry[] {
  return [
    ...existingEntries,
    ...newEntries,
  ]
}

export function getVisibleBattleLogEntries(
  entries: readonly BattleLogEntry[],
  visibleEntryCount: number,
): readonly BattleLogEntry[] {
  const normalizedVisibleEntryCount = Math.max(
    0,
    Math.floor(visibleEntryCount),
  )

  if (normalizedVisibleEntryCount === 0) {
    return []
  }

  return entries.slice(-normalizedVisibleEntryCount)
}

export function calculateNextBattleLogVisibleCount(
  currentVisibleEntryCount: number,
  totalEntryCount: number,
  pageSize: number,
): number {
  return Math.min(
    Math.max(0, Math.floor(totalEntryCount)),
    Math.max(0, Math.floor(currentVisibleEntryCount))
      + Math.max(0, Math.floor(pageSize)),
  )
}
