import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getRecruitmentActionPresentation,
} from '../../../src/components/recruitment/recruitmentActionPresentation.ts'

test('marks recruitment as available when the current cost is affordable', () => {
  const presentation = getRecruitmentActionPresentation({
    isBatchPending: false,
    money: 120,
    nextRecruitmentCost: 100,
  })

  assert.deepEqual(presentation, {
    accessibleLabel: '招募，費用 $100',
    detail: '$100',
    disabledReason: '',
    isDisabled: false,
    isRecruitmentAvailable: true,
    label: '招募',
  })
})

test('disables recruitment and explains the shortfall when money is insufficient', () => {
  const presentation = getRecruitmentActionPresentation({
    isBatchPending: false,
    money: 72.5,
    nextRecruitmentCost: 100,
  })

  assert.deepEqual(presentation, {
    accessibleLabel: '招募，費用 $100',
    detail: '$100',
    disabledReason: '金錢不足，還需要 $27.5。',
    isDisabled: true,
    isRecruitmentAvailable: false,
    label: '招募',
  })
})

test('keeps a paid candidate batch actionable without marking it as recruitable', () => {
  const presentation = getRecruitmentActionPresentation({
    isBatchPending: true,
    money: 0,
    nextRecruitmentCost: 100,
  })

  assert.deepEqual(presentation, {
    accessibleLabel: '查看本批候選人',
    detail: '已付款',
    disabledReason: '',
    isDisabled: false,
    isRecruitmentAvailable: false,
    label: '查看本批候選人',
  })
})
