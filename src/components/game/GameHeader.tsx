import {
  PROFESSIONS,
} from '../../configs/character/professions.ts'
import {
  calculateTotalDuesPerSecond,
} from '../../service/economy/calculateDuesIncome.ts'
import {
  useRoundStore,
} from '../../store/useRoundStore.ts'
import {
  RecruitmentAction,
} from '../recruitment/RecruitmentAction.tsx'
import {
  SaveControls,
} from '../save/SaveControls.tsx'
import './GameHeader.scss'

const MONEY_FORMATTER = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2,
})

export function GameHeader() {
  const money = useRoundStore((state) => state.money)
  const roster = useRoundStore((state) => state.roster)
  const rosterCapacity = useRoundStore((state) => state.rosterCapacity)
  const totalDuesPerSecond = calculateTotalDuesPerSecond(
    roster,
    PROFESSIONS,
  )

  return (
    <header className="game-header">
      <div className="game-header__brand">
        <p>Guild Office</p>
        <h1>Random Enlist</h1>
      </div>

      <dl className="game-header__metrics" aria-label="本輪狀態">
        <div>
          <dt>公會金庫</dt>
          <dd>${MONEY_FORMATTER.format(money)}</dd>
        </div>
        <div>
          <dt>總會費／秒</dt>
          <dd>+${totalDuesPerSecond}</dd>
        </div>
        <div>
          <dt>契約席位</dt>
          <dd>{roster.length} / {rosterCapacity}</dd>
        </div>
      </dl>

      <div className="game-header__actions">
        <SaveControls />
        <RecruitmentAction />
      </div>
    </header>
  )
}
