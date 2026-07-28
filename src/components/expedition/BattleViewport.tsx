import './BattleViewport.scss'
import {
  useCallback,
  useState,
} from 'react'
import {
  BATTLE_CONFIG,
} from '../../configs/combat/battleConfig.ts'
import {
  MONSTERS,
} from '../../configs/combat/monsters.ts'
import {
  PROTOTYPE_ENCOUNTER,
} from '../../configs/combat/prototypeEncounter.ts'
import {
  createBattleSetup,
} from '../../service/combat/battle/createBattleSetup.ts'
import type {
  BattleOutcome,
} from '../../service/combat/battle/combatTypes.ts'
import {
  useRoundStore,
} from '../../store/useRoundStore.ts'
import {
  BattleCanvas,
} from './battle/BattleCanvas.tsx'
import {
  FormationPreview,
} from '../formation/FormationPreview.tsx'

export function BattleViewport() {
  const [startError, setStartError] = useState<string | null>(null)
  const currentFormation = useRoundStore(
    (state) => state.currentFormation,
  )
  const roster = useRoundStore((state) => state.roster)
  const battleStatus = useRoundStore((state) => state.battleStatus)
  const battleOutcome = useRoundStore((state) => state.battleOutcome)
  const battleSession = useRoundStore((state) => state.battleSession)
  const beginBattle = useRoundStore((state) => state.beginBattle)
  const finishBattle = useRoundStore((state) => state.finishBattle)
  const returnToBattlePreparation = useRoundStore(
    (state) => state.returnToBattlePreparation,
  )
  const assignedMemberCount = currentFormation.slots.filter(
    ({ characterId }) => characterId !== null,
  ).length
  const handleBattleFinished = useCallback(
    (outcome: BattleOutcome) => {
      finishBattle(outcome)
    },
    [finishBattle],
  )

  function handleStartBattle(): void {
    try {
      const setup = createBattleSetup({
        battleConfig: BATTLE_CONFIG,
        encounter: PROTOTYPE_ENCOUNTER,
        formation: currentFormation,
        monsters: MONSTERS,
        roster,
      })

      if (setup.teams.player.length === 0) {
        setStartError('現正編隊沒有可出戰的成員。')
        return
      }

      setStartError(null)
      beginBattle({
        kind: 'encounter',
        setup,
      })
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : String(error)

      setStartError(`無法建立戰鬥：${message}`)
    }
  }

  function handleReturnToPreparation(): void {
    setStartError(null)
    returnToBattlePreparation()
  }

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

        {battleStatus === 'preparing' && assignedMemberCount === 0 ? (
          <div className="battle-viewport__empty">
            <div aria-hidden="true">
              <span>?</span>
            </div>
            <strong>尚未編成探險隊</strong>
            <p>從成員欄開啟編隊，安排下一場的正式出戰成員。</p>
          </div>
        ) : battleStatus === 'preparing' ? (
          <div className="battle-viewport__preparation">
            <FormationPreview
              formation={currentFormation}
              roster={roster}
            />
            <div className="battle-viewport__start-panel">
              <span>遭遇</span>
              <strong>{PROTOTYPE_ENCOUNTER.displayName}</strong>
              <small>
                敵方 {PROTOTYPE_ENCOUNTER.monsterIds.length} 名
              </small>
              <button type="button" onClick={handleStartBattle}>
                開始戰鬥
              </button>
              {startError ? (
                <p role="alert">{startError}</p>
              ) : null}
            </div>
          </div>
        ) : battleSession ? (
          <div className="battle-viewport__active-battle">
            <BattleCanvas
              setup={battleSession.setup}
              onBattleFinished={handleBattleFinished}
            />
            {battleStatus === 'finished' ? (
              <div className="battle-viewport__result">
                <strong>
                  {battleOutcome === 'player_victory'
                    ? battleSession.kind === 'champion'
                      ? '勝利，新冠軍已誕生'
                      : '我方勝利'
                    : '我方戰敗'}
                </strong>
                <button
                  type="button"
                  onClick={handleReturnToPreparation}
                >
                  返回整備
                </button>
              </div>
            ) : (
              <span className="battle-viewport__status">
                {battleSession.kind === 'champion'
                  ? '冠軍戰・自動戰鬥中'
                  : '自動戰鬥中'}
              </span>
            )}
          </div>
        ) : (
          <div className="battle-viewport__empty">
            <strong>戰鬥資料已中斷</strong>
            <button
              type="button"
              onClick={handleReturnToPreparation}
            >
              返回整備
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
