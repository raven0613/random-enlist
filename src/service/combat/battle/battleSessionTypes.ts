import type {
  ChampionChallengerSnapshot,
} from '../../champion/championTypes.ts'
import type {
  BattleOutcome,
  BattleSetup,
} from './combatTypes.ts'

export type BattleSessionStatus =
  | 'preparing'
  | 'fighting'
  | 'finished'

export type RoundBattleSession =
  | {
      readonly kind: 'encounter'
      readonly setup: BattleSetup
      readonly stageId: string
      readonly nodeId: string
    }
  | {
      readonly kind: 'champion'
      readonly setup: BattleSetup
      readonly challenger: ChampionChallengerSnapshot
    }

export function isBattleOutcome(
  value: unknown,
): value is BattleOutcome {
  return value === 'player_victory'
    || value === 'player_defeat'
}
