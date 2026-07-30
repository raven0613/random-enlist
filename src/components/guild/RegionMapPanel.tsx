import './RegionMapPanel.scss'
import {
  useState,
} from 'react'
import {
  FORMATION_CONFIG,
} from '../../configs/combat/formationConfig.ts'
import {
  useRoundStore,
} from '../../store/useRoundStore.ts'
import {
  StageDetails,
} from './StageDetails.tsx'
import {
  StageMapCard,
} from './StageMapCard.tsx'

export function RegionMapPanel() {
  const [actionError, setActionError] = useState<string | null>(null)
  const roundMap = useRoundStore((state) => state.roundMap)
  const selectedStageId = useRoundStore(
    (state) => state.selectedStageId,
  )
  const completedStageIds = useRoundStore(
    (state) => state.completedStageIds,
  )
  const finalStageUnlockBossCount = useRoundStore(
    (state) => state.levelRules.finalStageUnlockBossCount,
  )
  const activeExpedition = useRoundStore(
    (state) => state.activeExpedition,
  )
  const isFinalStageUnlocked = useRoundStore(
    (state) => state.isFinalStageUnlocked,
  )
  const isFinalMissionCompleted = useRoundStore(
    (state) => state.isFinalMissionCompleted,
  )
  const champion = useRoundStore((state) => state.champion)
  const nextChampionCandidate = useRoundStore(
    (state) => state.nextChampionCandidate,
  )
  const battleStatus = useRoundStore((state) => state.battleStatus)
  const currentFormation = useRoundStore(
    (state) => state.currentFormation,
  )
  const selectStage = useRoundStore((state) => state.selectStage)
  const startSelectedStage = useRoundStore(
    (state) => state.startSelectedStage,
  )
  const startChampionChallenge = useRoundStore(
    (state) => state.startChampionChallenge,
  )
  const selectedStage = [
    ...roundMap.sideStages,
    roundMap.finalStage,
  ].find(({ id }) => id === selectedStageId)
  const completedSideBossCount = roundMap.sideStages.filter(
    ({ id }) => completedStageIds.includes(id),
  ).length
  const finalStageUnlockLabel =
    `擊敗 ${finalStageUnlockBossCount} 名區域 Boss 後解鎖`
  const assignedMemberCount = currentFormation.slots.filter(
    ({ characterId }) => characterId !== null,
  ).length

  function handleSelectStage(stageId: string): void {
    const result = selectStage(stageId)

    setActionError(
      result.ok
        ? null
        : result.reason === 'stage_locked'
          ? '魔王城尚未解鎖。'
          : '無法選取這個地點。',
    )
  }

  function handleStartStage(): void {
    const result = startSelectedStage()

    setActionError(
      result.ok
        ? null
        : result.reason === 'battle_unavailable'
          ? '目前戰鬥尚未結束。'
          : '目前無法開始此遠征。',
    )
  }

  function handleChampionChallenge(): void {
    const result = startChampionChallenge()

    if (result.ok) {
      setActionError(null)
      return
    }

    setActionError(
      result.reason === 'formation_incomplete'
        ? `冠軍戰需要完整 ${FORMATION_CONFIG.maxPlayerFormationSize} 人現正編隊。`
        : result.reason === 'invalid_challenger'
          ? `無法建立冠軍戰：${result.message}`
          : '競技場目前尚未開放。',
    )
  }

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
        <span>
          區域 Boss・{completedSideBossCount}/
          {roundMap.sideStages.length}
        </span>
      </header>

      <div className="region-map-panel__content">
        <div className="region-map-panel__locations">
          <div className="region-map-panel__stage-grid">
            {roundMap.sideStages.map((stage) => (
              <StageMapCard
                key={stage.id}
                stage={stage}
                isCompleted={completedStageIds.includes(stage.id)}
                isSelected={selectedStageId === stage.id}
                onSelect={() => handleSelectStage(stage.id)}
              />
            ))}
          </div>

          <div className="region-map-panel__special-locations">
            <StageMapCard
              stage={roundMap.finalStage}
              isCompleted={isFinalMissionCompleted}
              isLocked={!isFinalStageUnlocked}
              lockedLabel={finalStageUnlockLabel}
              isSelected={selectedStageId === roundMap.finalStage.id}
              onSelect={() => handleSelectStage(roundMap.finalStage.id)}
            />
            <div className="special-location special-location--dungeon">
              <strong>永久地下城</strong>
              <small>樓層系統後續接入</small>
            </div>
            <div className="special-location special-location--arena">
              <strong>競技場・{champion.name}</strong>
              <small>
                {isFinalMissionCompleted
                  ? `目前冠軍維持 ${champion.roundsDefended} 輪`
                  : '完成任務後才會解鎖'}
              </small>
              {nextChampionCandidate ? (
                <small className="special-location__candidate">
                  下輪候選・{nextChampionCandidate.name}
                  （後續勝利會覆蓋）
                  <span>
                    {nextChampionCandidate.members.map(
                      ({ name }) => name,
                    ).join('・')}
                  </span>
                </small>
              ) : null}
              <button
                type="button"
                disabled={
                  !isFinalMissionCompleted
                  || battleStatus !== 'preparing'
                }
                onClick={handleChampionChallenge}
              >
                {isFinalMissionCompleted
                  ? `挑戰（${assignedMemberCount}/${FORMATION_CONFIG.maxPlayerFormationSize}）`
                  : '尚未解鎖'}
              </button>
            </div>
          </div>
        </div>

        {selectedStage ? (
          <StageDetails
            stage={selectedStage}
            isActive={activeExpedition?.stageId === selectedStage.id}
            isCompleted={
              selectedStage.id === roundMap.finalStage.id
                ? isFinalMissionCompleted
                : completedStageIds.includes(selectedStage.id)
            }
            isLocked={
              selectedStage.id === roundMap.finalStage.id
              && !isFinalStageUnlocked
            }
            lockedLabel={finalStageUnlockLabel}
            onStart={handleStartStage}
            startError={actionError}
          />
        ) : (
          <aside className="stage-details stage-details--empty">
            <strong>
              本輪 {roundMap.sideStages.length} 個關卡已生成
            </strong>
            <p>選擇任一地點查看異象、Boss 與遠征獎勵。</p>
            {actionError ? <p role="alert">{actionError}</p> : null}
          </aside>
        )}
      </div>
    </section>
  )
}
