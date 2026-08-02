import type {
  BattleHudScenarioPresentation,
} from './battleHudPresentation.ts'

interface BattleDefenseStatusProps {
  readonly pendingLootMoney: number
  readonly scenario: Extract<
    BattleHudScenarioPresentation,
    { readonly type: 'defense' }
  >
}

function formatCountdown(seconds: number): string {
  return seconds <= 0 ? '即將進場' : `${seconds.toFixed(1)} 秒`
}

export function BattleDefenseStatus({
  pendingLootMoney,
  scenario,
}: BattleDefenseStatusProps) {
  return (
    <aside className="battle-defense-status" aria-label="防線狀態">
      <div className="battle-defense-status__summary">
        <span>
          據點耐久
          <strong>
            {scenario.outpostCurrentDurability}
            ／{scenario.outpostMaximumDurability}
          </strong>
        </span>
        <span>
          波次
          <strong>
            {scenario.currentWaveNumber}／{scenario.totalWaves}
          </strong>
        </span>
        <span>
          待保全收益
          <strong>{pendingLootMoney} 金</strong>
        </span>
      </div>

      <div className="battle-defense-status__preview">
        <span>下一波</span>
        {scenario.nextWaveSeconds === null ? (
          <strong>所有波次已進場</strong>
        ) : (
          <>
            <strong>{formatCountdown(scenario.nextWaveSeconds)}</strong>
            <small>
              {scenario.nextWaveEnemies.map(
                ({ count, displayName, traits }) => {
                  const traitText = traits.length > 0
                    ? `（${traits.join('／')}）`
                    : ''

                  return `${displayName} ×${count}${traitText}`
                },
              ).join('、')}
            </small>
          </>
        )}
      </div>
    </aside>
  )
}
