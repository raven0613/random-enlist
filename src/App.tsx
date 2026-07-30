import './App.scss'
import {
  AbilityGrowthModalProvider,
} from './components/character/AbilityGrowthModal.tsx'
import { BattleViewport } from './components/expedition/BattleViewport.tsx'
import {
  ExpeditionExitConfirmation,
} from './components/expedition/ExpeditionExitConfirmation.tsx'
import { FormationOverlay } from './components/formation/FormationOverlay.tsx'
import { FusionOverlay } from './components/fusion/FusionOverlay.tsx'
import { GameHeader } from './components/game/GameHeader.tsx'
import { useRoundTicker } from './components/game/useRoundTicker.ts'
import { GuildNoticeBoard } from './components/guild/GuildNoticeBoard.tsx'
import { RegionMapPanel } from './components/guild/RegionMapPanel.tsx'
import { RecruitmentOverlay } from './components/recruitment/RecruitmentOverlay.tsx'
import { RosterPanel } from './components/roster/RosterPanel.tsx'
import { useRoundStore } from './store/useRoundStore.ts'

function App() {
  useRoundTicker()
  const roundSequence = useRoundStore(
    (state) => state.roundSequence,
  )

  return (
    <AbilityGrowthModalProvider>
      <div className="game-shell">
        <GameHeader />

        <main className="game-workspace">
          <div className="game-workspace__guild">
            <RegionMapPanel />
            <GuildNoticeBoard />
          </div>

          <div className="game-workspace__expedition">
            <BattleViewport key={roundSequence} />
            <RosterPanel />
          </div>
        </main>

        <RecruitmentOverlay />
        <FormationOverlay />
        <FusionOverlay />
        <ExpeditionExitConfirmation />
      </div>
    </AbilityGrowthModalProvider>
  )
}

export default App
