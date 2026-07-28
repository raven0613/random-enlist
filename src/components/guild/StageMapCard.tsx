import type {
  GeneratedStage,
} from '../../service/levels/levelTypes.ts'

interface StageMapCardProps {
  readonly isCompleted: boolean
  readonly isLocked?: boolean
  readonly isSelected: boolean
  readonly lockedLabel?: string
  readonly onSelect: () => void
  readonly stage: GeneratedStage
}

export function StageMapCard({
  isCompleted,
  isLocked = false,
  isSelected,
  lockedLabel = '尚未解鎖',
  onSelect,
  stage,
}: StageMapCardProps) {
  return (
    <button
      className={[
        'stage-map-card',
        `stage-map-card--${stage.difficulty}`,
        isSelected ? 'stage-map-card--selected' : '',
      ].filter(Boolean).join(' ')}
      type="button"
      onClick={onSelect}
      aria-pressed={isSelected}
      aria-disabled={isLocked}
    >
      <span className="stage-map-card__warning">
        <i aria-hidden="true">◆</i>
        {stage.warningLabel}
      </span>
      <strong>{stage.displayName}</strong>
      <small>Boss・{stage.bossDisplayName}</small>
      <em>
        {isLocked
          ? lockedLabel
          : isCompleted
            ? '已完成'
            : stage.challengeTags.join('・')}
      </em>
    </button>
  )
}
