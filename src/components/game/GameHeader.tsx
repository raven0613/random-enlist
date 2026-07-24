import {
  PROFESSIONS,
} from '../../configs/character/professions.ts'
import {
  calculateTotalDuesPerSecond,
} from '../../service/economy/calculateDuesIncome.ts'
import {
  useRoundStore,
} from '../../store/useRoundStore.ts'
import './GameHeader.scss'

const MONEY_FORMATTER = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2,
})

export function GameHeader() {
  const money = useRoundStore((state) => state.money)
  const nextRecruitmentCost = useRoundStore(
    (state) => state.nextRecruitmentCost,
  )
  const roster = useRoundStore((state) => state.roster)
  const rosterCapacity = useRoundStore((state) => state.rosterCapacity)
  const totalDuesPerSecond = calculateTotalDuesPerSecond(
    roster,
    PROFESSIONS,
  )

  return (
    <header className="game-header">
      <div className="game-header__brand">
        <p>Guild Office · Recruitment Desk</p>
        <h1>Random Enlist</h1>
        <span>臨時冒險團人事處</span>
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
          <dt>下次招募</dt>
          <dd>${nextRecruitmentCost}</dd>
        </div>
        <div>
          <dt>契約席位</dt>
          <dd>{roster.length} / {rosterCapacity}</dd>
        </div>
      </dl>
    </header>
  )
}
