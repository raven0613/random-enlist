import type {
  CharacterPortraitId,
} from '../../../configs/character/characterPortraits.ts'
import type {
  CharacterRarityId,
} from '../../../configs/character/characterRarities.ts'
import type {
  BattleEvent,
  BattleState,
  BattleTeamId,
} from '../../../service/combat/battle/combatTypes.ts'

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
}

export interface BattlePresentationUpdate
  extends BattleHudSnapshot {
  readonly events: readonly BattleEvent[]
}

export type BattleLogEntryKind =
  | 'damage'
  | 'healing'
  | 'shield'

export interface BattleLogEntry {
  readonly id: string
  readonly isLethal: boolean
  readonly kind: BattleLogEntryKind
  readonly text: string
}

function clampRatio(value: number): number {
  return Math.min(1, Math.max(0, value))
}

export function createBattleHudSnapshot(
  state: Pick<BattleState, 'combatants'>,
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
  }
}

export function appendBattleLogEntries(
  existingEntries: readonly BattleLogEntry[],
  newEntries: readonly BattleLogEntry[],
  maximumEntries: number,
): readonly BattleLogEntry[] {
  if (maximumEntries <= 0) {
    return []
  }

  const combinedEntries = [
    ...existingEntries,
    ...newEntries,
  ]

  return combinedEntries.slice(-maximumEntries)
}
