import './BattleHud.scss'
import type {
  BattleHudSnapshot,
  BattleLogEntry,
} from './battleHudPresentation.ts'
import {
  BattleLogPanel,
} from './BattleLogPanel.tsx'
import {
  BattlePartyStatus,
} from './BattlePartyStatus.tsx'

interface BattleHudProps {
  readonly entries: readonly BattleLogEntry[]
  readonly snapshot: BattleHudSnapshot
}

export function BattleHud({
  entries,
  snapshot,
}: BattleHudProps) {
  return (
    <div className="battle-hud">
      <BattlePartyStatus members={snapshot.partyMembers} />
      <div className="battle-hud__log-space" aria-hidden="true" />
      <BattleLogPanel entries={entries} />
    </div>
  )
}
