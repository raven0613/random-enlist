import type {
  ExpeditionBattleSettlement,
} from '../../service/levels/levelTypes.ts'

interface ExpeditionSettlementPanelProps {
  readonly onDismiss: () => void
  readonly settlement: ExpeditionBattleSettlement
}

function formatPercent(rate: number): string {
  return `${Math.round(rate * 100)}%`
}

export function ExpeditionSettlementPanel({
  onDismiss,
  settlement,
}: ExpeditionSettlementPanelProps) {
  const title = settlement.kind === 'defeat'
    ? '遠征戰敗結算'
    : settlement.kind === 'boss_victory'
      ? '關卡完成結算'
      : '節點勝利結算'

  return (
    <section className="expedition-settlement" aria-label={title}>
      <span>Expedition Settlement</span>
      <strong>{title}</strong>

      <dl>
        {settlement.kind === 'node_victory' ? (
          <>
            <div>
              <dt>本節點新增</dt>
              <dd>+{settlement.nodeLootMoney} 金</dd>
            </div>
            <div>
              <dt>待保全收益</dt>
              <dd>{settlement.pendingLootMoney} 金</dd>
            </div>
            <div>
              <dt>實際帶回</dt>
              <dd>尚未入帳</dd>
            </div>
          </>
        ) : (
          <>
            <div>
              <dt>待保全收益</dt>
              <dd>{settlement.pendingLootMoney} 金</dd>
            </div>
            {settlement.kind === 'defeat' ? (
              <div>
                <dt>搶救比例</dt>
                <dd>{formatPercent(settlement.salvageRate)}</dd>
              </div>
            ) : null}
            <div>
              <dt>實際帶回</dt>
              <dd>{settlement.returnedMoney} 金</dd>
            </div>
            {settlement.kind === 'defeat' ? (
              <div>
                <dt>未能帶回</dt>
                <dd>{settlement.lostMoney} 金</dd>
              </div>
            ) : (
              <div>
                <dt>完成獎勵</dt>
                <dd>{settlement.completionMoney} 金</dd>
              </div>
            )}
          </>
        )}
      </dl>

      <button type="button" onClick={onDismiss}>
        {settlement.kind === 'node_victory'
          ? '選擇遠征能力'
          : '返回整備'}
      </button>
    </section>
  )
}
