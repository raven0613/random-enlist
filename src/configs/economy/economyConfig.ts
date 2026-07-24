export interface EconomyConfig {
  readonly duesSettlementIntervalMilliseconds: number
}

export const ECONOMY_CONFIG = {
  duesSettlementIntervalMilliseconds: 250,
} as const satisfies EconomyConfig
