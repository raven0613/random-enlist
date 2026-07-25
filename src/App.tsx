import './App.scss'
import { BattleViewport } from './components/expedition/BattleViewport.tsx'
import { GameHeader } from './components/game/GameHeader.tsx'
import { useRoundTicker } from './components/game/useRoundTicker.ts'
import { GuildNoticeBoard } from './components/guild/GuildNoticeBoard.tsx'
import { RegionMapPanel } from './components/guild/RegionMapPanel.tsx'
import { RecruitmentOverlay } from './components/recruitment/RecruitmentOverlay.tsx'
import { RosterPanel } from './components/roster/RosterPanel.tsx'

function App() {
  useRoundTicker()

  return (
    <div className="game-shell">
      <GameHeader />

      <main className="game-workspace">
        <div className="game-workspace__guild">
          <RegionMapPanel />
          <GuildNoticeBoard />
        </div>

        <div className="game-workspace__expedition">
          <BattleViewport />
          <RosterPanel />
        </div>
      </main>

      <RecruitmentOverlay />
    </div>
  )
}

export default App
