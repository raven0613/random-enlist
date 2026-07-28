import type {
  BattleSetup,
} from '../service/combat/battle/combatTypes.ts'
import type {
  ChampionChallengerSnapshot,
} from '../service/champion/championTypes.ts'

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
