import {
  useState,
} from 'react'
import {
  RECRUITMENT_CONFIG,
} from '../../configs/recruitment/recruitmentConfig.ts'
import type {
  CandidateCharacter,
} from '../../service/character/characterTypes.ts'
import type {
  OpenRecruitmentResult,
  RecruitmentPhase,
  SelectCandidateResult,
} from '../../service/recruitment/recruitmentTypes.ts'
import {
  useRoundStore,
} from '../../store/useRoundStore.ts'
import {
  CandidateCard,
} from './CandidateCard.tsx'
import {
  ReplacementPanel,
} from './ReplacementPanel.tsx'
import './RecruitmentPanel.scss'

const MONEY_FORMATTER = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2,
})

function findReplacementCandidate(
  phase: Extract<
    RecruitmentPhase,
    {
      status: 'choosing_replacement'
    }
  >,
): CandidateCharacter {
  const candidate = phase.batch.candidates.find(
    ({ id }) => id === phase.selectedCandidateId,
  )

  if (!candidate) {
    throw new Error(
      `Cannot render replacement: selected candidate "${phase.selectedCandidateId}" was not found`,
    )
  }

  return candidate
}

function getOpenRecruitmentErrorMessage(
  result: Exclude<OpenRecruitmentResult, { ok: true }>,
): string {
  switch (result.reason) {
    case 'batch_pending':
      return '請先完成目前這批履歷的錄用流程。'
    case 'insufficient_funds':
      return '目前金錢不足，尚未扣款或產生候選人。'
    case 'roster_full':
      return '目前無法開啟滿員招募，請重新確認席位狀態。'
  }
}

function getCandidateSelectionErrorMessage(
  result: Exclude<SelectCandidateResult, { ok: true }>,
): string {
  switch (result.reason) {
    case 'candidate_not_found':
      return '找不到這名候選人，請重新檢查目前這批履歷。'
    case 'no_batch':
      return '目前沒有可處理的招募批次。'
    case 'roster_full':
      return '席位已滿，請先完成替換確認。'
  }
}

export function RecruitmentPanel() {
  const [interactionMessage, setInteractionMessage] = useState('')
  const money = useRoundStore((state) => state.money)
  const nextRecruitmentCost = useRoundStore(
    (state) => state.nextRecruitmentCost,
  )
  const recruitmentPhase = useRoundStore(
    (state) => state.recruitmentPhase,
  )
  const roster = useRoundStore((state) => state.roster)
  const rosterCapacity = useRoundStore((state) => state.rosterCapacity)
  const openRecruitment = useRoundStore((state) => state.openRecruitment)
  const selectCandidate = useRoundStore((state) => state.selectCandidate)
  const confirmReplacement = useRoundStore(
    (state) => state.confirmReplacement,
  )
  const isMoneyInsufficient = money < nextRecruitmentCost
  const isRosterFull = roster.length >= rosterCapacity
  const disabledReason = isMoneyInsufficient
    ? `金錢不足，還需要 $${MONEY_FORMATTER.format(nextRecruitmentCost - money)}。`
    : ''
  const handleOpenRecruitment = () => {
    const result = openRecruitment()

    setInteractionMessage(
      result.ok ? '' : getOpenRecruitmentErrorMessage(result),
    )
  }
  const handleCandidateSelection = (candidateId: string) => {
    const result = selectCandidate(candidateId)

    setInteractionMessage(
      result.ok ? '' : getCandidateSelectionErrorMessage(result),
    )
  }

  return (
    <section
      className="recruitment-panel"
      aria-labelledby="recruitment-heading"
    >
      <div className="recruitment-panel__heading">
        <div>
          <p className="section-kicker">Personnel Review / 01</p>
          <h2 id="recruitment-heading">公會履歷審核</h2>
        </div>
        <p>
          每批履歷只能錄用一人。請比較本職、戰鬥能力與會費，
          再決定誰值得占用本輪席位。
        </p>
      </div>

      {recruitmentPhase.status === 'closed' ? (
        <div className="recruitment-panel__closed">
          <div className="recruitment-panel__stamp" aria-hidden="true">
            OPEN
            <span>RECRUITMENT</span>
          </div>
          <div>
            <h3>申請下一批履歷</h3>
            <p>
              支付後將取得 {RECRUITMENT_CONFIG.candidatesPerBatch} 名候選人。
              {isRosterFull
                ? '目前席位已滿，錄用後需要確認替換一名現有角色。'
                : '費用會隨本輪招募次數增加。'}
            </p>
          </div>
          <button
            type="button"
            disabled={isMoneyInsufficient}
            aria-describedby="recruitment-action-message"
            onClick={handleOpenRecruitment}
          >
            支付 ${nextRecruitmentCost} 審核履歷
          </button>
          <p
            className="recruitment-panel__message"
            id="recruitment-action-message"
            aria-live={interactionMessage ? 'polite' : undefined}
          >
            {disabledReason || interactionMessage}
          </p>
        </div>
      ) : recruitmentPhase.status === 'choosing_candidate' ? (
        <div className="recruitment-panel__candidates">
          <div className="recruitment-panel__batch-note">
            <strong>本批候選</strong>
            <span>只能錄用一名，確認後其餘履歷將作廢。</span>
          </div>
          <ul>
            {recruitmentPhase.batch.candidates.map((candidate) => (
              <CandidateCard
                key={candidate.id}
                candidate={candidate}
                onSelect={handleCandidateSelection}
              />
            ))}
          </ul>
          <p
            className="recruitment-panel__batch-message"
            aria-live="polite"
          >
            {interactionMessage}
          </p>
        </div>
      ) : (
        <ReplacementPanel
          candidate={findReplacementCandidate(recruitmentPhase)}
          roster={roster}
          onConfirm={confirmReplacement}
        />
      )}
    </section>
  )
}
