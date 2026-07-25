import './BattleViewport.scss'

export function BattleViewport() {
  return (
    <section
      className="battle-viewport"
      aria-labelledby="battle-viewport-heading"
    >
      <div className="battle-viewport__route" aria-label="遠征節點">
        <span className="battle-viewport__node battle-viewport__node--current">
          公會
        </span>
        <i aria-hidden="true" />
        <span className="battle-viewport__node">未確認</span>
        <i aria-hidden="true" />
        <span className="battle-viewport__node">未確認</span>
      </div>

      <div className="battle-viewport__field">
        <header>
          <p className="section-kicker">Expedition View</p>
          <h2 id="battle-viewport-heading">橫向戰鬥</h2>
        </header>

        <div className="battle-viewport__empty">
          <div aria-hidden="true">
            <span>?</span>
          </div>
          <strong>尚未編成探險隊</strong>
          <p>戰鬥系統接入後，角色與技能進度會顯示在這個區域。</p>
        </div>
      </div>
    </section>
  )
}
