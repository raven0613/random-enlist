export interface PassiveRuntimeState {
  readonly countersByEffectId: Readonly<Record<string, number>>
  readonly armedEffectIds: readonly string[]
  readonly consumedEffectIds: readonly string[]
  readonly lastTriggeredGroupIdByEffectId:
    Readonly<Record<string, string>>
}

export function createPassiveRuntimeState(): PassiveRuntimeState {
  return {
    countersByEffectId: {},
    armedEffectIds: [],
    consumedEffectIds: [],
    lastTriggeredGroupIdByEffectId: {},
  }
}
