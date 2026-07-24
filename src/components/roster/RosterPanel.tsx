import {
  useRoundStore,
} from '../../store/useRoundStore.ts'
import {
  CharacterSummary,
} from '../character/CharacterSummary.tsx'
import './RosterPanel.scss'

export function RosterPanel() {
  const roster = useRoundStore((state) => state.roster)
  const rosterCapacity = useRoundStore((state) => state.rosterCapacity)

  return (
    <section className="roster-panel" aria-labelledby="roster-heading">
      <div className="roster-panel__heading">
        <div>
          <p className="section-kicker">Active Contracts / 03</p>
          <h2 id="roster-heading">本輪角色席位</h2>
        </div>
        <strong>{roster.length} / {rosterCapacity}</strong>
      </div>

      {roster.length === 0 ? (
        <div className="roster-panel__empty">
          <span aria-hidden="true">＋</span>
          <div>
            <h3>尚未錄用任何角色</h3>
            <p>完成第一批履歷審核後，錄用角色會保存在這裡。</p>
          </div>
        </div>
      ) : (
        <ul className="roster-panel__list">
          {roster.map((character) => (
            <li key={character.id}>
              <CharacterSummary character={character} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
