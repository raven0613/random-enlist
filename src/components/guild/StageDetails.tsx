import type {
  GeneratedStage,
} from '../../service/levels/levelTypes.ts'

interface StageDetailsProps {
  readonly isActive: boolean
  readonly isCompleted: boolean
  readonly isLocked: boolean
  readonly lockedLabel: string
  readonly onStart: () => void
  readonly stage: GeneratedStage
  readonly startError: string | null
}

export function StageDetails({
  isActive,
  isCompleted,
  isLocked,
  lockedLabel,
  onStart,
  stage,
  startError,
}: StageDetailsProps) {
  return (
    <aside className="stage-details">
      <span>{stage.warningLabel}</span>
      <strong>{stage.displayName}</strong>
      <p>{stage.description}</p>
      <dl>
        <div>
          <dt>主要課題</dt>
          <dd>{stage.challengeTags.join('・')}</dd>
        </div>
        <div>
          <dt>區域 Boss</dt>
          <dd>{stage.bossDisplayName}</dd>
        </div>
        <div>
          <dt>整輪獎勵</dt>
          <dd>
            {stage.rewardLabel}
            {stage.completionMoney > 0
              ? `・${stage.completionMoney} 金`
              : ''}
          </dd>
        </div>
      </dl>
      <button type="button" disabled={isLocked} onClick={onStart}>
        {isLocked
          ? lockedLabel
          : isActive
            ? '重新開始此遠征'
            : isCompleted
              ? '再次挑戰'
              : '開始遠征'}
      </button>
      {startError ? <p role="alert">{startError}</p> : null}
    </aside>
  )
}
