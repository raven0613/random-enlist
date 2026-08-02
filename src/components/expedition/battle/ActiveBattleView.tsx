import {
  useCallback,
  useRef,
  useState,
} from 'react'
import type {
  BattleOutcome,
  BattleSetup,
} from '../../../service/combat/battle/combatTypes.ts'
import type {
  BattleSessionStatus,
} from '../../../store/battle/battleStoreActions.ts'
import {
  appendBattleLogEntries,
} from './battleHudPresentation.ts'
import type {
  BattleHudSnapshot,
  BattleLogEntry,
  BattlePresentationUpdate,
} from './battleHudPresentation.ts'
import {
  BattleCanvas,
} from './BattleCanvas.tsx'
import {
  BattleHud,
} from './BattleHud.tsx'
import {
  createBattleLogEntries,
} from './createBattleLogEntries.ts'

const EMPTY_HUD_SNAPSHOT: BattleHudSnapshot = {
  combatants: [],
  partyMembers: [],
  scenario: { type: 'arena' },
}

interface ActiveBattleViewProps {
  readonly battleKind: 'encounter' | 'champion'
  readonly battleOutcome: BattleOutcome | null
  readonly battleStatus: BattleSessionStatus
  readonly onBattleFinished: (outcome: BattleOutcome) => void
  readonly onReturnToPreparation: () => void
  readonly pendingLootMoney: number | null
  readonly setup: BattleSetup
}

export function ActiveBattleView({
  battleKind,
  battleOutcome,
  battleStatus,
  onBattleFinished,
  onReturnToPreparation,
  pendingLootMoney,
  setup,
}: ActiveBattleViewProps) {
  const [hudSnapshot, setHudSnapshot] = useState(
    EMPTY_HUD_SNAPSHOT,
  )
  const [logEntries, setLogEntries] = useState<
    readonly BattleLogEntry[]
  >([])
  const nextLogSequenceRef = useRef(1)
  const handleBattlePresentation = useCallback(
    (update: BattlePresentationUpdate) => {
      setHudSnapshot({
        combatants: update.combatants,
        partyMembers: update.partyMembers,
        scenario: update.scenario,
      })

      if (update.events.length === 0) {
        return
      }

      const newEntries = createBattleLogEntries({
        combatants: update.combatants,
        events: update.events,
        startingSequence: nextLogSequenceRef.current,
      })

      if (newEntries.length === 0) {
        return
      }

      nextLogSequenceRef.current += newEntries.length
      setLogEntries((existingEntries) =>
        appendBattleLogEntries(
          existingEntries,
          newEntries,
        )
      )
    },
    [],
  )

  return (
    <div className="battle-viewport__active-battle">
      <BattleCanvas
        setup={setup}
        onBattleFinished={onBattleFinished}
        onBattlePresentation={handleBattlePresentation}
      />
      <BattleHud
        entries={logEntries}
        pendingLootMoney={pendingLootMoney}
        snapshot={hudSnapshot}
      />

      {battleStatus === 'finished' ? (
        <div className="battle-viewport__result">
          <strong>
            {battleOutcome === 'player_victory'
              ? battleKind === 'champion'
                ? '勝利，已登錄為下輪冠軍候選'
                : '我方勝利'
              : '我方戰敗'}
          </strong>
          <button
            type="button"
            onClick={onReturnToPreparation}
          >
            {battleKind === 'encounter'
              ? '查看結算'
              : '返回整備'}
          </button>
        </div>
      ) : (
        <span className="battle-viewport__status">
          {battleKind === 'champion'
            ? '冠軍戰・自動戰鬥中'
            : '自動戰鬥中'}
        </span>
      )}
    </div>
  )
}
