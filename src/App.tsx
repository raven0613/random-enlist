import './App.scss'
import { GameHeader } from './components/game/GameHeader.tsx'
import { useRoundTicker } from './components/game/useRoundTicker.ts'
import { RecruitmentPanel } from './components/recruitment/RecruitmentPanel.tsx'
import { RosterPanel } from './components/roster/RosterPanel.tsx'

function App() {
  useRoundTicker()

  return (
    <div className="game-shell">
      <GameHeader />

      <main className="game-content">
        <RecruitmentPanel />
        <RosterPanel />
      </main>

      <footer className="game-footer">
        <span>Random Enlist</span>
        <span>核心原型 · 席位與會費</span>
      </footer>
    </div>
  )
}

export default App
