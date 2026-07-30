import {
  useState,
} from 'react'
import type {
  OpenRecruitmentResult,
} from '../../service/recruitment/recruitmentTypes.ts'
import {
  useRoundStore,
} from '../../store/useRoundStore.ts'
import {
  getRecruitmentActionPresentation,
} from './recruitmentActionPresentation.ts'
import './RecruitmentAction.scss'

function getOpenRecruitmentErrorMessage(
  result: Exclude<OpenRecruitmentResult, { ok: true }>,
): string {
  switch (result.reason) {
    case 'batch_pending':
      return '請先完成目前這批履歷。'
    case 'insufficient_funds':
      return '目前金錢不足，尚未扣款。'
    case 'roster_full':
      return '目前無法開啟滿員招募，請重新確認席位狀態。'
  }
}

export function RecruitmentAction() {
  const [interactionMessage, setInteractionMessage] = useState('')
  const money = useRoundStore((state) => state.money)
  const nextRecruitmentCost = useRoundStore(
    (state) => state.nextRecruitmentCost,
  )
  const recruitmentPhase = useRoundStore(
    (state) => state.recruitmentPhase,
  )
  const openRecruitment = useRoundStore((state) => state.openRecruitment)
  const openRecruitmentOverlay = useRoundStore(
    (state) => state.openRecruitmentOverlay,
  )
  const isBatchPending = recruitmentPhase.status !== 'closed'
  const presentation = getRecruitmentActionPresentation({
    isBatchPending,
    money,
    nextRecruitmentCost,
  })

  const handleOpenRecruitment = () => {
    if (isBatchPending) {
      openRecruitmentOverlay()
      setInteractionMessage('')
      return
    }

    const result = openRecruitment()

    setInteractionMessage(
      result.ok ? '' : getOpenRecruitmentErrorMessage(result),
    )
  }

  const actionMessage =
    presentation.disabledReason || interactionMessage
  const buttonClassName = presentation.isRecruitmentAvailable
    ? 'recruitment-action__button recruitment-action__button--available'
    : 'recruitment-action__button'

  return (
    <div className="recruitment-action">
      <button
        aria-label={presentation.accessibleLabel}
        aria-describedby={
          actionMessage ? 'recruitment-action-message' : undefined
        }
        className={buttonClassName}
        type="button"
        disabled={presentation.isDisabled}
        onClick={handleOpenRecruitment}
      >
        <span className="recruitment-action__label">
          {presentation.label}
        </span>
        <strong className="recruitment-action__detail">
          {presentation.detail}
        </strong>
      </button>
      {actionMessage && (
        <p
          id="recruitment-action-message"
          aria-live={interactionMessage ? 'polite' : undefined}
        >
          {actionMessage}
        </p>
      )}
    </div>
  )
}
