import {
  useEffect,
  useRef,
  useState,
} from 'react'
import {
  useRoundStore,
} from '../../store/useRoundStore.ts'
import type {
  RoundLevelMap,
} from '../../service/levels/levelTypes.ts'
import type {
  ExpeditionExitConfirmation as ExpeditionExitConfirmationState,
} from '../../store/levels/levelStoreActions.ts'
import './ExpeditionExitConfirmation.scss'

function getStageById(
  roundMap: RoundLevelMap,
  stageId: string,
) {
  return [
    ...roundMap.sideStages,
    roundMap.finalStage,
  ].find(({ id }) => id === stageId)
}

export function ExpeditionExitConfirmation() {
  const dialogRef = useRef<HTMLElement>(null)
  const [failure, setFailure] = useState<{
    readonly confirmation: ExpeditionExitConfirmationState
    readonly message: string
  } | null>(null)
  const confirmation = useRoundStore(
    (state) => state.pendingExpeditionExitConfirmation,
  )
  const activeExpedition = useRoundStore(
    (state) => state.activeExpedition,
  )
  const roundMap = useRoundStore((state) => state.roundMap)
  const confirmExpeditionExit = useRoundStore(
    (state) => state.confirmExpeditionExit,
  )
  const cancelExpeditionExit = useRoundStore(
    (state) => state.cancelExpeditionExit,
  )

  useEffect(() => {
    if (!confirmation) {
      return
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        cancelExpeditionExit()
      }
    }

    dialogRef.current?.focus()
    globalThis.addEventListener('keydown', handleKeyDown)

    return () => {
      globalThis.removeEventListener('keydown', handleKeyDown)
    }
  }, [cancelExpeditionExit, confirmation])

  if (!confirmation || !activeExpedition) {
    return null
  }

  const visibleConfirmation = confirmation
  const currentStage = getStageById(
    roundMap,
    activeExpedition.stageId,
  )
  const destinationStage = confirmation.kind === 'switch'
    ? getStageById(roundMap, confirmation.destinationStageId)
    : null
  const isRestart =
    destinationStage?.id === activeExpedition.stageId
  const heading = confirmation.kind === 'abandon'
    ? '確定放棄遠征？'
    : isRestart
      ? '確定重新開始遠征？'
      : '確定切換遠征？'
  const confirmLabel = confirmation.kind === 'abandon'
    ? '放棄遠征'
    : isRestart
      ? '放棄進度並重新開始'
      : `放棄並前往${destinationStage?.displayName ?? '新地點'}`

  function handleConfirm(): void {
    const result = confirmExpeditionExit()

    if (!result.ok) {
      setFailure({
        confirmation: visibleConfirmation,
        message: '目前無法完成這項操作，原遠征仍保留。',
      })
    }
  }

  return (
    <div
      className="expedition-exit-confirmation"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          cancelExpeditionExit()
        }
      }}
    >
      <section
        ref={dialogRef}
        className="expedition-exit-confirmation__dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="expedition-exit-heading"
        tabIndex={-1}
      >
        <p className="section-kicker">Expedition Warning</p>
        <h2 id="expedition-exit-heading">{heading}</h2>
        <p>
          目前正在探索
          <strong>{currentStage?.displayName ?? '此區域'}</strong>
          。確認後會失去：
        </p>
        <ul>
          <li>
            目前進度（已完成
            {' '}{activeExpedition.completedNodeIds.length} 個節點）
          </li>
          <li>
            臨時遠征能力
            {' '}（{activeExpedition.abilityIds.length} 項）
          </li>
          <li>
            尚未領取的獎勵
            {' '}（{activeExpedition.pendingRewardOptionIds.length} 組）
          </li>
        </ul>
        {destinationStage ? (
          <p>
            接下來將從
            <strong>{destinationStage.displayName}</strong>
            的起點開始。
          </p>
        ) : null}
        <p role="alert" aria-live="polite">
          {failure?.confirmation === confirmation
            ? failure.message
            : ''}
        </p>
        <div>
          <button type="button" onClick={cancelExpeditionExit}>
            保留目前遠征
          </button>
          <button
            className="expedition-exit-confirmation__confirm"
            type="button"
            onClick={handleConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </section>
    </div>
  )
}
