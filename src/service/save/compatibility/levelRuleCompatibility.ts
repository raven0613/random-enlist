export interface SavedLevelRuleCompatibility {
  readonly finalStageUnlockBossCount: number
}

const SAVED_LEVEL_RULES: Readonly<
  Record<string, SavedLevelRuleCompatibility>
> = {
  'round-level-v1': {
    finalStageUnlockBossCount: 3,
  },
}

export function getSavedLevelRuleCompatibility(
  rulesVersion: unknown,
): SavedLevelRuleCompatibility | null {
  return typeof rulesVersion === 'string'
    ? SAVED_LEVEL_RULES[rulesVersion] ?? null
    : null
}
