import {
  useState,
} from 'react'
import type {
  OpenRecruitmentResult,
} from '../../service/recruitment/recruitmentTypes.ts'
import {
  useRoundStore,
} from '../../store/useRoundStore.ts'
import './RecruitmentAction.scss'

const MONEY_FORMATTER = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2,
})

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
  const isMoneyInsufficient = money < nextRecruitmentCost
  const amountMissing = nextRecruitmentCost - money
  const disabledReason = !isBatchPending && isMoneyInsufficient
      ? `金錢不足，還需要 $${MONEY_FORMATTER.format(amountMissing)}。`
      : ''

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

  return (
    <div className="recruitment-action">
      <button
        type="button"
        disabled={!isBatchPending && isMoneyInsufficient}
        aria-describedby="recruitment-action-message"
        onClick={handleOpenRecruitment}
      >
        <span>
          {isBatchPending ? '查看本批候選人' : '招募新成員'}
        </span>
        <strong>
          {isBatchPending ? '已付款' : `$${nextRecruitmentCost}`}
        </strong>
      </button>
      <p
        id="recruitment-action-message"
        aria-live={interactionMessage ? 'polite' : undefined}
      >
        {disabledReason || interactionMessage}
      </p>
    </div>
  )
}
