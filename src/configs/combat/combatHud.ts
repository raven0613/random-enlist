export interface CombatHudConfig {
  readonly battlefieldBottomPaddingPixels: number
  readonly maximumLogEntries: number
  readonly scrollBottomThresholdPixels: number
  readonly snapshotUpdateIntervalSeconds: number
}

export const COMBAT_HUD_CONFIG = {
  battlefieldBottomPaddingPixels: 10,
  maximumLogEntries: 240,
  scrollBottomThresholdPixels: 8,
  snapshotUpdateIntervalSeconds: 0.1,
} as const satisfies CombatHudConfig
