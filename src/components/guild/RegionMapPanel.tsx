import './RegionMapPanel.scss'

export function RegionMapPanel() {
  return (
    <section
      className="region-map-panel"
      aria-labelledby="region-map-heading"
    >
      <header className="region-map-panel__heading">
        <div>
          <p className="section-kicker">Region Board</p>
          <h2 id="region-map-heading">區域地圖</h2>
        </div>
        <span>尚未展開遠征</span>
      </header>

      <div className="region-map-panel__canvas">
        <div className="region-map-panel__route" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <div className="region-map-panel__empty">
          <strong>等待第一份區域情報</strong>
          <p>探索與派遣系統接入後，可由右側成員欄安排角色。</p>
        </div>
      </div>
    </section>
  )
}
