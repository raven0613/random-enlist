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
import {
  calculateNextBattleLogVisibleCount,
  getVisibleBattleLogEntries,
} from './battleHudPresentation.ts'

interface BattleLogPanelProps {
  readonly entries: readonly BattleLogEntry[]
}

export function BattleLogPanel({
  entries,
}: BattleLogPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [visibleEntryCount, setVisibleEntryCount] = useState<number>(
    COMBAT_HUD_CONFIG.initialVisibleLogEntries,
  )
  const logRef = useRef<HTMLDivElement>(null)
  const previousEntryCountRef = useRef(entries.length)
  const previousScrollHeightRef = useRef<number | null>(null)
  const shouldFollowLatestRef = useRef(true)
  const visibleEntries = getVisibleBattleLogEntries(
    entries,
    visibleEntryCount,
  )
  const hasEarlierEntries = visibleEntries.length < entries.length

  useLayoutEffect(() => {
    const log = logRef.current

    if (!log) {
      return
    }

    const addedEntryCount = Math.max(
      0,
      entries.length - previousEntryCountRef.current,
    )

    previousEntryCountRef.current = entries.length

    if (
      addedEntryCount > 0
      && !shouldFollowLatestRef.current
    ) {
      previousScrollHeightRef.current = log.scrollHeight
      setVisibleEntryCount((currentVisibleEntryCount) =>
        Math.min(
          entries.length,
          currentVisibleEntryCount + addedEntryCount,
        )
      )
      return
    }

    if (previousScrollHeightRef.current !== null) {
      log.scrollTop +=
        log.scrollHeight - previousScrollHeightRef.current
      previousScrollHeightRef.current = null
      return
    }

    if (shouldFollowLatestRef.current) {
      log.scrollTop = log.scrollHeight
    }
  }, [entries, visibleEntryCount])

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

  function handleLoadEarlierEntries(): void {
    const log = logRef.current

    if (log) {
      previousScrollHeightRef.current = log.scrollHeight
    }

    shouldFollowLatestRef.current = false
    setVisibleEntryCount((currentVisibleEntryCount) =>
      calculateNextBattleLogVisibleCount(
        currentVisibleEntryCount,
        entries.length,
        COMBAT_HUD_CONFIG.earlierLogEntriesPageSize,
      )
    )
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
        {hasEarlierEntries ? (
          <button
            className="battle-log-panel__load-earlier"
            type="button"
            onClick={handleLoadEarlierEntries}
          >
            顯示較早戰報
          </button>
        ) : null}
        {entries.length === 0 ? (
          <p className="battle-log-panel__empty">
            戰鬥結果會顯示在這裡。
          </p>
        ) : visibleEntries.map((entry) => (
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
