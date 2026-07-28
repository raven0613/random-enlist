import {
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import {
  COMBAT_HUD_CONFIG,
} from '../../../configs/combat/combatHud.ts'
import type {
  BattleLogEntry,
} from './battleHudPresentation.ts'

interface BattleLogPanelProps {
  readonly entries: readonly BattleLogEntry[]
}

export function BattleLogPanel({
  entries,
}: BattleLogPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const logRef = useRef<HTMLDivElement>(null)
  const shouldFollowLatestRef = useRef(true)

  useLayoutEffect(() => {
    const log = logRef.current

    if (log && shouldFollowLatestRef.current) {
      log.scrollTop = log.scrollHeight
    }
  }, [entries])

  function handleScroll(): void {
    const log = logRef.current

    if (!log) {
      return
    }

    const distanceFromBottom =
      log.scrollHeight - log.scrollTop - log.clientHeight

    shouldFollowLatestRef.current =
      distanceFromBottom
      <= COMBAT_HUD_CONFIG.scrollBottomThresholdPixels
  }

  return (
    <section
      className={[
        'battle-log-panel',
        isExpanded ? 'battle-log-panel--expanded' : '',
      ].filter(Boolean).join(' ')}
      aria-label="即時戰報"
    >
      <header className="battle-log-panel__header">
        <strong>即時戰報</strong>
        <button
          type="button"
          aria-expanded={isExpanded}
          aria-label={isExpanded ? '收合即時戰報' : '展開即時戰報'}
          onClick={() => setIsExpanded((current) => !current)}
        >
          <span aria-hidden="true">
            {isExpanded ? '▼' : '▲'}
          </span>
        </button>
      </header>

      <div
        className="battle-log-panel__entries"
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-relevant="additions"
        onScroll={handleScroll}
      >
        {entries.length === 0 ? (
          <p className="battle-log-panel__empty">
            戰鬥結果會顯示在這裡。
          </p>
        ) : entries.map((entry) => (
          <p
            key={entry.id}
            className={[
              'battle-log-panel__entry',
              `battle-log-panel__entry--${entry.kind}`,
              entry.isLethal
                ? 'battle-log-panel__entry--lethal'
                : '',
            ].filter(Boolean).join(' ')}
          >
            {entry.text}
          </p>
        ))}
      </div>
    </section>
  )
}
