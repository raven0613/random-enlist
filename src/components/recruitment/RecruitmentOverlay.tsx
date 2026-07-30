import {
  useEffect,
  useRef,
  useState,
} from 'react'
import {
  getFormationCharacterIds,
} from '../../service/combat/formation/formationOperations.ts'
import type {
  CandidateCharacter,
} from '../../service/character/characterTypes.ts'
import type {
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
  useAbilityGrowthModal,
} from '../character/abilityGrowthModalContext.ts'
import {
  ReplacementPanel,
} from './ReplacementPanel.tsx'
import './RecruitmentOverlay.scss'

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

function getCandidateFusionErrorMessage(
  reason:
    | 'candidate_batch_not_found'
    | 'candidate_not_found'
    | 'fusion_already_open',
): string {
  switch (reason) {
    case 'candidate_batch_not_found':
      return '目前沒有可投入合成的候選批次。'
    case 'candidate_not_found':
      return '找不到這名候選人，請重新檢查目前這批履歷。'
    case 'fusion_already_open':
      return '目前已有一個合成流程正在處理。'
  }
}

export function RecruitmentOverlay() {
  const { isAbilityGrowthModalActive } =
    useAbilityGrowthModal()
  const dialogRef = useRef<HTMLElement>(null)
  const [interactionMessage, setInteractionMessage] = useState('')
  const recruitmentPhase = useRoundStore(
    (state) => state.recruitmentPhase,
  )
  const fusionPhase = useRoundStore((state) => state.fusionPhase)
  const isRecruitmentOverlayOpen = useRoundStore(
    (state) => state.isRecruitmentOverlayOpen,
  )
  const roster = useRoundStore((state) => state.roster)
  const currentFormation = useRoundStore(
    (state) => state.currentFormation,
  )
  const selectCandidate = useRoundStore((state) => state.selectCandidate)
  const confirmReplacement = useRoundStore(
    (state) => state.confirmReplacement,
  )
  const returnToCandidateSelection = useRoundStore(
    (state) => state.returnToCandidateSelection,
  )
  const openFusionWithCandidate = useRoundStore(
    (state) => state.openFusionWithCandidate,
  )
  const closeRecruitmentOverlay = useRoundStore(
    (state) => state.closeRecruitmentOverlay,
  )

  useEffect(() => {
    if (
      !isRecruitmentOverlayOpen
      || fusionPhase.status !== 'closed'
      || recruitmentPhase.status === 'closed'
    ) {
      return
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape'
        && !isAbilityGrowthModalActive()
      ) {
        closeRecruitmentOverlay()
      }
    }

    dialogRef.current?.focus()
    globalThis.addEventListener('keydown', handleKeyDown)

    return () => {
      globalThis.removeEventListener('keydown', handleKeyDown)
    }
  }, [
    closeRecruitmentOverlay,
    fusionPhase.status,
    isRecruitmentOverlayOpen,
    isAbilityGrowthModalActive,
    recruitmentPhase.status,
  ])

  if (
    !isRecruitmentOverlayOpen
    ||
    recruitmentPhase.status === 'closed'
    || fusionPhase.status !== 'closed'
  ) {
    return null
  }

  const handleCandidateSelection = (candidateId: string) => {
    const result = selectCandidate(candidateId)

    setInteractionMessage(
      result.ok ? '' : getCandidateSelectionErrorMessage(result),
    )
  }

  const isChoosingCandidate =
    recruitmentPhase.status === 'choosing_candidate'

  const handleCandidateFusion = (candidateId: string) => {
    const result = openFusionWithCandidate(candidateId)

    if (!result.ok) {
      setInteractionMessage(getCandidateFusionErrorMessage(
        result.reason,
      ))
      return
    }

    setInteractionMessage('')
  }

  return (
    <div
      className="recruitment-overlay"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          closeRecruitmentOverlay()
        }
      }}
    >
      <section
        className="recruitment-overlay__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="recruitment-overlay-heading"
        ref={dialogRef}
        tabIndex={-1}
      >
        <header className="recruitment-overlay__heading">
          <div>
            <p className="section-kicker">
              {isChoosingCandidate
                ? 'Personnel Review'
                : 'Replacement Review'}
            </p>
            <h2 id="recruitment-overlay-heading">
              {isChoosingCandidate ? '本批候選人' : '確認替換席位'}
            </h2>
          </div>
          <p>
            {isChoosingCandidate
              ? '只能錄用一名；確認後，其餘履歷會立即作廢。'
              : '選擇一名現有角色，確認後才會完成替換。'}
          </p>
          <button
            type="button"
            onClick={closeRecruitmentOverlay}
          >
            關閉
          </button>
        </header>

        <div className="recruitment-overlay__body">
          {isChoosingCandidate ? (
            <>
              <ul className="recruitment-overlay__candidates">
                {recruitmentPhase.batch.candidates.map((candidate) => (
                  <CandidateCard
                    key={candidate.id}
                    candidate={candidate}
                    onFuse={handleCandidateFusion}
                    onSelect={handleCandidateSelection}
                  />
                ))}
              </ul>
              <p
                className="recruitment-overlay__message"
                aria-live="polite"
              >
                {interactionMessage}
              </p>
            </>
          ) : (
            <ReplacementPanel
              assignedCharacterIds={
                new Set(
                  getFormationCharacterIds(currentFormation),
                )
              }
              candidate={findReplacementCandidate(recruitmentPhase)}
              roster={roster}
              onConfirm={confirmReplacement}
              onReturn={() => {
                const result = returnToCandidateSelection()

                setInteractionMessage(
                  result.ok
                    ? ''
                    : '目前沒有可返回的替換流程。',
                )
              }}
            />
          )}
        </div>
      </section>
    </div>
  )
}
