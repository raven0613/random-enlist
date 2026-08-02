import './BattleHud.scss'
import type {
  BattleHudSnapshot,
  BattleLogEntry,
} from './battleHudPresentation.ts'
import {
  BattleDefenseStatus,
} from './BattleDefenseStatus.tsx'
import {
  BattleLogPanel,
} from './BattleLogPanel.tsx'
import {
  BattlePartyStatus,
} from './BattlePartyStatus.tsx'

interface BattleHudProps {
  readonly entries: readonly BattleLogEntry[]
  readonly pendingLootMoney: number | null
  readonly snapshot: BattleHudSnapshot
}

export function BattleHud({
  entries,
  pendingLootMoney,
  snapshot,
}: BattleHudProps) {
  return (
    <div className="battle-hud">
      {snapshot.scenario.type === 'defense'
      && pendingLootMoney !== null ? (
        <BattleDefenseStatus
          pendingLootMoney={pendingLootMoney}
          scenario={snapshot.scenario}
        />
      ) : null}
      <BattlePartyStatus members={snapshot.partyMembers} />
      <div className="battle-hud__log-space" aria-hidden="true" />
      <BattleLogPanel entries={entries} />
    </div>
  )
}
