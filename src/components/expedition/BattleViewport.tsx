import './BattleViewport.scss'
import {
  useCallback,
  useState,
} from 'react'
import {
  LEVEL_CONTENT,
} from '../../configs/levels/levelContent.ts'
import type {
  BattleOutcome,
} from '../../service/combat/battle/combatTypes.ts'
import type {
  GeneratedCombatNode,
  GeneratedLevelNode,
} from '../../service/levels/levelTypes.ts'
import {
  useRoundStore,
} from '../../store/useRoundStore.ts'
import {
  ActiveBattleView,
} from './battle/ActiveBattleView.tsx'
import {
  FormationPreview,
} from '../formation/FormationPreview.tsx'
import {
  ExpeditionSettlementPanel,
} from './ExpeditionSettlementPanel.tsx'
import {
  ExpeditionRoute,
} from './ExpeditionRoute.tsx'

function isCombatNode(
  node: GeneratedLevelNode | undefined,
): node is GeneratedCombatNode {
  return node?.type === 'combat'
    || node?.type === 'elite'
    || node?.type === 'boss'
}

export function BattleViewport() {
  const [actionError, setActionError] = useState<string | null>(null)
  const currentFormation = useRoundStore(
    (state) => state.currentFormation,
  )
  const roster = useRoundStore((state) => state.roster)
  const roundMap = useRoundStore((state) => state.roundMap)
  const activeExpedition = useRoundStore(
    (state) => state.activeExpedition,
  )
  const latestExpeditionSettlement = useRoundStore(
    (state) => state.latestExpeditionSettlement,
  )
  const battleStatus = useRoundStore((state) => state.battleStatus)
  const battleOutcome = useRoundStore((state) => state.battleOutcome)
  const battleSession = useRoundStore((state) => state.battleSession)
  const moveCurrentFormationMember = useRoundStore(
    (state) => state.moveCurrentFormationMember,
  )
  const finishBattle = useRoundStore((state) => state.finishBattle)
  const returnToBattlePreparation = useRoundStore(
    (state) => state.returnToBattlePreparation,
  )
  const selectActiveExpeditionNode = useRoundStore(
    (state) => state.selectActiveExpeditionNode,
  )
  const resolveCurrentNonCombatNode = useRoundStore(
    (state) => state.resolveCurrentNonCombatNode,
  )
  const startCurrentLevelBattle = useRoundStore(
    (state) => state.startCurrentLevelBattle,
  )
  const settleCurrentLevelBattle = useRoundStore(
    (state) => state.settleCurrentLevelBattle,
  )
  const chooseExpeditionAbility = useRoundStore(
    (state) => state.chooseExpeditionAbility,
  )
  const dismissExpeditionSettlement = useRoundStore(
    (state) => state.dismissExpeditionSettlement,
  )
  const abandonActiveExpedition = useRoundStore(
    (state) => state.abandonActiveExpedition,
  )
  const stage = activeExpedition
    ? [
      ...roundMap.sideStages,
      roundMap.finalStage,
    ].find(({ id }) => id === activeExpedition.stageId) ?? null
    : null
  const currentNode = stage?.nodes.find(
    ({ id }) => id === activeExpedition?.currentNodeId,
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
    const result = startCurrentLevelBattle()

    setActionError(
      result.ok
        ? null
        : result.reason === 'formation_empty'
          ? '現正編隊沒有可出戰的成員。'
          : result.message ?? '無法建立此節點戰鬥。',
    )
  }

  function handleReturnFromBattle(): void {
    if (battleSession?.kind === 'encounter') {
      const result = settleCurrentLevelBattle()

      setActionError(
        result.ok ? null : '無法結算目前的關卡戰鬥。',
      )
      return
    }

    setActionError(null)
    returnToBattlePreparation()
  }

  function handleSelectNode(nodeId: string): void {
    const result = selectActiveExpeditionNode(nodeId)
    setActionError(result.ok ? null : '這個節點目前不可前往。')
  }

  function handleResolveNonCombatNode(): void {
    const result = resolveCurrentNonCombatNode()
    setActionError(result.ok ? null : '無法完成目前節點。')
  }

  function handleChooseAbility(abilityId: string): void {
    const result = chooseExpeditionAbility(abilityId)
    setActionError(result.ok ? null : '這個能力目前不可選擇。')
  }

  return (
    <section
      className="battle-viewport"
      aria-labelledby="battle-viewport-heading"
    >
      <ExpeditionRoute
        expedition={activeExpedition}
        stage={stage}
        onSelectNode={handleSelectNode}
      />

      <div className="battle-viewport__field">
        <header>
          <p className="section-kicker">Expedition View</p>
          <h2 id="battle-viewport-heading">
            {stage?.displayName ?? '橫向戰鬥'}
          </h2>
        </header>

        {battleStatus !== 'preparing' && battleSession ? (
          <ActiveBattleView
            battleKind={battleSession.kind}
            battleOutcome={battleOutcome}
            battleStatus={battleStatus}
            setup={battleSession.setup}
            pendingLootMoney={
              battleSession.kind === 'encounter'
                ? activeExpedition?.pendingLootMoney ?? null
                : null
            }
            onBattleFinished={handleBattleFinished}
            onReturnToPreparation={handleReturnFromBattle}
          />
        ) : latestExpeditionSettlement ? (
          <ExpeditionSettlementPanel
            settlement={latestExpeditionSettlement}
            onDismiss={dismissExpeditionSettlement}
          />
        ) : !stage || !activeExpedition ? (
          <div className="battle-viewport__empty">
            <div aria-hidden="true"><span>⌖</span></div>
            <strong>先從區域地圖選擇探索地點</strong>
            <p>
              本輪 {roundMap.sideStages.length} 個前置關卡都已生成並可立即挑戰。
            </p>
          </div>
        ) : activeExpedition.pendingRewardOptionIds.length > 0 ? (
          <div className="expedition-reward">
            <span>戰鬥勝利・本關限定</span>
            <strong>選擇一項遠征能力</strong>
            <div>
              {activeExpedition.pendingRewardOptionIds.map(
                (abilityId) => {
                  const ability = LEVEL_CONTENT.expeditionAbilities.find(
                    ({ id }) => id === abilityId,
                  )

                  return ability ? (
                    <button
                      key={ability.id}
                      type="button"
                      onClick={() => handleChooseAbility(ability.id)}
                    >
                      <strong>{ability.displayName}</strong>
                      <small>{ability.description}</small>
                    </button>
                  ) : null
                },
              )}
            </div>
          </div>
        ) : activeExpedition.currentNodeId === null ? (
          <div className="battle-viewport__empty">
            <strong>選擇下一個節點</strong>
            <p>可前往的節點已在上方路線中亮起。</p>
          </div>
        ) : currentNode?.type === 'event'
          || currentNode?.type === 'treasure' ? (
          <div className="expedition-event">
            <span>{currentNode.type === 'event' ? '事件' : '寶箱'}</span>
            <strong>{currentNode.displayName}</strong>
            <p>{currentNode.description}</p>
            <button type="button" onClick={handleResolveNonCombatNode}>
              繼續前進
            </button>
          </div>
        ) : isCombatNode(currentNode) ? (
          <div className="battle-viewport__preparation">
            {assignedMemberCount === 0 ? (
              <div className="battle-viewport__empty">
                <strong>尚未編成探險隊</strong>
                <p>從成員欄開啟編隊，安排正式出戰成員。</p>
              </div>
            ) : (
              <FormationPreview
                formation={currentFormation}
                roster={roster}
                onMoveMember={moveCurrentFormationMember}
              />
            )}
            <div className="battle-viewport__start-panel">
              <span>{currentNode.type === 'boss' ? 'Boss' : '遭遇'}</span>
              <strong>{currentNode.displayName}</strong>
              <small>{stage.description}</small>
              <button
                type="button"
                disabled={assignedMemberCount === 0}
                onClick={handleStartBattle}
              >
                開始戰鬥
              </button>
            </div>
          </div>
        ) : (
          <div className="battle-viewport__empty">
            <strong>節點資料無法讀取</strong>
          </div>
        )}

        {stage && battleStatus === 'preparing' ? (
          <button
            className="battle-viewport__abandon"
            type="button"
            onClick={abandonActiveExpedition}
          >
            放棄遠征
          </button>
        ) : null}
        {actionError ? (
          <p className="battle-viewport__action-error" role="alert">
            {actionError}
          </p>
        ) : null}
      </div>
    </section>
  )
}
