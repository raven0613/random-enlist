import type {
  BattleExperienceSummary,
} from '../../src/service/levels/balance/battleExperienceSimulation.ts'

export interface ComparisonPair {
  readonly level5: BattleExperienceSummary
  readonly level8: BattleExperienceSummary
}

export interface PairMetrics {
  readonly averageEnemyHealthImprovement: number
  readonly focusCount: number
  readonly outcomeUpgrades: number
  readonly overwhelmedCount: number
  readonly visibleCount: number
}

export function hasVisibleBattleChange(
  level5: BattleExperienceSummary,
  level8: BattleExperienceSummary,
): boolean {
  if (
    level5.outcome === 'player_victory'
    && level8.outcome === 'player_defeat'
  ) {
    return false
  }

  const firstDefeat5 = level5.firstPlayerDefeatTimeSeconds
    ?? level5.simulationTimeSeconds
  const firstDefeat8 = level8.firstPlayerDefeatTimeSeconds
    ?? level8.simulationTimeSeconds
  const enemyActionCount5 = level5.enemyBasicAttackCount
    + level5.enemySkillCastCount
  const enemyActionCount8 = level8.enemyBasicAttackCount
    + level8.enemySkillCastCount

  return (
    (
      level5.outcome === 'player_defeat'
      && level8.outcome === 'player_victory'
    )
    || level5.remainingEnemyHealthRatio
      - level8.remainingEnemyHealthRatio >= 0.1
    || level5.remainingEnemyCount - level8.remainingEnemyCount >= 2
    || level8.clearedWaveCount - level5.clearedWaveCount >= 1
    || level8.survivingPlayerCount - level5.survivingPlayerCount >= 1
    || level8.playerHealthRatio - level5.playerHealthRatio >= 0.1
    || level5.playerDamageTaken - level8.playerDamageTaken
      >= Math.max(10, level5.playerDamageTaken * 0.1)
    || enemyActionCount5 - enemyActionCount8
      >= Math.max(3, enemyActionCount5 * 0.1)
    || level8.otherPlayerSkillCastCount
      - level5.otherPlayerSkillCastCount >= 2
    || level8.leftmostPlayerPositionX
      - level5.leftmostPlayerPositionX >= 5
    || firstDefeat8 - firstDefeat5 >= 3
    || (
      level5.remainingOutpostDurability !== null
      && level8.remainingOutpostDurability !== null
      && level8.remainingOutpostDurability
        - level5.remainingOutpostDurability >= 1
    )
    || level5.waveOverlapSeconds - level8.waveOverlapSeconds >= 3
    || (
      level5.outcome === 'player_victory'
      && level8.outcome === 'player_victory'
      && level8.simulationTimeSeconds
        <= level5.simulationTimeSeconds * 0.85
    )
  )
}

export function hasFocusEffectChange(
  earlier: BattleExperienceSummary,
  later: BattleExperienceSummary,
): boolean {
  const growsBy = (before: number, after: number, ratio: number) =>
    after - before >= 1 && after >= before * ratio

  return (
    later.focusSkillDefeatCount - earlier.focusSkillDefeatCount >= 1
    || later.focusSkillCastCount - earlier.focusSkillCastCount >= 1
    || later.focusSkillEffectiveHitCount
      - earlier.focusSkillEffectiveHitCount >= 2
    || later.focusMaximumStepEffectiveHitCount
      - earlier.focusMaximumStepEffectiveHitCount >= 2
    || later.focusMaximumStepDefeatCount
      - earlier.focusMaximumStepDefeatCount >= 1
    || growsBy(earlier.focusSkillDamage, later.focusSkillDamage, 1.12)
    || growsBy(
      earlier.focusMaximumStepDamage,
      later.focusMaximumStepDamage,
      1.2,
    )
    || growsBy(earlier.focusHealing, later.focusHealing, 1.12)
    || growsBy(earlier.focusShieldApplied, later.focusShieldApplied, 1.12)
    || later.focusForcedDisplacementDistance
      - earlier.focusForcedDisplacementDistance >= 4
    || later.focusStatusApplicationCount
      - earlier.focusStatusApplicationCount >= 2
  )
}

export function summarizePairs(
  pairs: readonly ComparisonPair[],
): PairMetrics {
  return {
    visibleCount: pairs.filter(({ level5, level8 }) =>
      hasVisibleBattleChange(level5, level8)
    ).length,
    focusCount: pairs.filter(({ level5, level8 }) =>
      hasFocusEffectChange(level5, level8)
    ).length,
    outcomeUpgrades: pairs.filter(({ level5, level8 }) =>
      level5.outcome === 'player_defeat'
      && level8.outcome === 'player_victory'
    ).length,
    overwhelmedCount: pairs.filter(({ level8 }) =>
      level8.outcome === 'player_defeat'
      && level8.remainingEnemyHealthRatio >= 0.5
    ).length,
    averageEnemyHealthImprovement: pairs.reduce(
      (total, { level5, level8 }) =>
        total + level5.remainingEnemyHealthRatio
          - level8.remainingEnemyHealthRatio,
      0,
    ) / Math.max(1, pairs.length),
  }
}

export function compareMetrics(
  left: PairMetrics,
  right: PairMetrics,
): number {
  return (
    right.visibleCount - left.visibleCount
    || left.overwhelmedCount - right.overwhelmedCount
    || right.outcomeUpgrades - left.outcomeUpgrades
    || right.focusCount - left.focusCount
    || right.averageEnemyHealthImprovement
      - left.averageEnemyHealthImprovement
  )
}

export function formatMetric(value: number): string {
  return value.toFixed(2)
}
