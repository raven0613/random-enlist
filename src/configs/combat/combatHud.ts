export interface CombatHudConfig {
  readonly battlefieldBottomPaddingPixels: number
  readonly earlierLogEntriesPageSize: number
  readonly initialVisibleLogEntries: number
  readonly scrollBottomThresholdPixels: number
  readonly snapshotUpdateIntervalSeconds: number
}

export const COMBAT_HUD_CONFIG = {
  battlefieldBottomPaddingPixels: 10,
  earlierLogEntriesPageSize: 240,
  initialVisibleLogEntries: 240,
  scrollBottomThresholdPixels: 8,
  snapshotUpdateIntervalSeconds: 0.1,
} as const satisfies CombatHudConfig
