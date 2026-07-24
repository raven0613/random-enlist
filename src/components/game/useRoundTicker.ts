import {
  useEffect,
} from 'react'
import {
  ECONOMY_CONFIG,
} from '../../configs/economy/economyConfig.ts'
import {
  useRoundStore,
} from '../../store/useRoundStore.ts'

const MILLISECONDS_PER_SECOND = 1_000

export function useRoundTicker(): void {
  const advanceRoundTime = useRoundStore(
    (state) => state.advanceRoundTime,
  )

  useEffect(() => {
    let previousTimestamp = performance.now()

    const intervalIdentifier = window.setInterval(() => {
      const currentTimestamp = performance.now()
      const elapsedSeconds =
        (currentTimestamp - previousTimestamp) / MILLISECONDS_PER_SECOND

      previousTimestamp = currentTimestamp
      advanceRoundTime(elapsedSeconds)
    }, ECONOMY_CONFIG.duesSettlementIntervalMilliseconds)

    return () => {
      window.clearInterval(intervalIdentifier)
    }
  }, [advanceRoundTime])
}
