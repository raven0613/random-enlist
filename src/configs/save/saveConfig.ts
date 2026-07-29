export interface SaveConfig {
  readonly gameVersion: string
  readonly autosaveDelayMilliseconds: number
  readonly maximumEncodedCharacters: number
  readonly maximumDecodedBytes: number
}

export const SAVE_CONFIG = {
  gameVersion: '0.0.0',
  autosaveDelayMilliseconds: 2_000,
  maximumEncodedCharacters: 5_000_000,
  maximumDecodedBytes: 10_000_000,
} as const satisfies SaveConfig
