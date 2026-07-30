const MONEY_FORMATTER = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2,
})

interface RecruitmentActionPresentationInput {
  readonly isBatchPending: boolean
  readonly money: number
  readonly nextRecruitmentCost: number
}

export interface RecruitmentActionPresentation {
  readonly accessibleLabel: string
  readonly detail: string
  readonly disabledReason: string
  readonly isDisabled: boolean
  readonly isRecruitmentAvailable: boolean
  readonly label: string
}

export function getRecruitmentActionPresentation({
  isBatchPending,
  money,
  nextRecruitmentCost,
}: RecruitmentActionPresentationInput): RecruitmentActionPresentation {
  if (isBatchPending) {
    return {
      accessibleLabel: '查看本批候選人',
      detail: '已付款',
      disabledReason: '',
      isDisabled: false,
      isRecruitmentAvailable: false,
      label: '查看本批候選人',
    }
  }

  const formattedCost = MONEY_FORMATTER.format(nextRecruitmentCost)
  const amountMissing = nextRecruitmentCost - money
  const isDisabled = amountMissing > 0

  return {
    accessibleLabel: `招募，費用 $${formattedCost}`,
    detail: `$${formattedCost}`,
    disabledReason: isDisabled
      ? `金錢不足，還需要 $${MONEY_FORMATTER.format(amountMissing)}。`
      : '',
    isDisabled,
    isRecruitmentAvailable: !isDisabled,
    label: '招募',
  }
}
