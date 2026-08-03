import assert from 'node:assert/strict'
import {
  ACTIVE_SKILLS,
} from '../../src/configs/combat/activeSkills.ts'
import type {
  ActiveSkillBranch,
  ActiveSkillId,
} from '../../src/configs/combat/activeSkills.ts'
import {
  BATTLE_CONFIG,
} from '../../src/configs/combat/battleConfig.ts'
import type {
  BattleExperienceSummary,
} from '../../src/service/levels/balance/battleExperienceSimulation.ts'
import {
  simulateBattleExperience,
} from '../../src/service/levels/balance/battleExperienceSimulation.ts'
import type {
  GeneratedStage,
} from '../../src/service/levels/levelTypes.ts'
import {
  BRANCHES,
  collectStages,
  createAnalysisSetup,
  SKILL_DEFINITIONS,
} from './skillStageExperienceFixtures.ts'
import type {
  ScenarioDefinition,
  SkillDefinition,
} from './skillStageExperienceFixtures.ts'
import {
  compareMetrics,
  formatMetric,
  summarizePairs,
} from './skillStageExperienceMetrics.ts'
import type {
  ComparisonPair,
  PairMetrics,
} from './skillStageExperienceMetrics.ts'

const MAXIMUM_STEP_COUNT = 30_000

interface PressureProfile {
  readonly attackRatio: number
  readonly healthRatio: number
  readonly id: string
  readonly targetEnemyCount: 10 | 12 | 14
}

interface PressureResult {
  readonly branch: ActiveSkillBranch
  readonly level: 5 | 8
  readonly profileId: string
  readonly scenario: ScenarioDefinition
  readonly skillId: ActiveSkillId
  readonly summary: BattleExperienceSummary
}

interface RankedProfile {
  readonly metrics: PairMetrics
  readonly pairs: readonly ComparisonPair[]
  readonly profile: PressureProfile
}

const PRESSURE_SHAPES = [
  { id: 'standard', healthRatio: 1, attackRatio: 1 },
  { id: 'low-damage', healthRatio: 1, attackRatio: 0.5 },
  { id: 'fragile', healthRatio: 0.65, attackRatio: 1 },
  { id: 'showcase', healthRatio: 0.65, attackRatio: 0.5 },
] as const

const PRESSURE_PROFILES = [10, 12, 14].flatMap(
  (targetEnemyCount) => PRESSURE_SHAPES.map((shape) => ({
    ...shape,
    id: `${targetEnemyCount}-${shape.id}`,
    targetEnemyCount,
  })),
) satisfies readonly PressureProfile[]

const SKILL_GROUPS = [
  {
    id: '群體輸出與控制',
    skillIds: [
      'gale_arrow',
      'arc_cannon',
      'explosive_fireball',
      'whirlwind_slash',
    ],
  },
  {
    id: '單體與條件聯動',
    skillIds: [
      'poison_knife',
      'expose_thrust',
      'tactical_mark',
      'abnormal_resonance',
    ],
  },
  {
    id: '續戰與前線',
    skillIds: ['emergency_heal', 'shield_bash'],
  },
] as const satisfies readonly {
  readonly id: string
  readonly skillIds: readonly ActiveSkillId[]
}[]

function runSimulation(
  definition: SkillDefinition,
  scenario: ScenarioDefinition,
  branch: ActiveSkillBranch,
  level: 5 | 8,
  profile: PressureProfile,
  stages: ReadonlyMap<string, GeneratedStage>,
): PressureResult {
  const setup = createAnalysisSetup({
    allocation: profile.targetEnemyCount,
    branch,
    definition,
    level,
    pressureEnemyAttackRatio: profile.attackRatio,
    pressureEnemyHealthRatio: profile.healthRatio,
    scenario,
    stages,
  })

  return {
    branch,
    level,
    profileId: profile.id,
    scenario,
    skillId: definition.skillId,
    summary: simulateBattleExperience({
      battleConfig: BATTLE_CONFIG,
      focusCombatantId: `player:${definition.focusMemberId}`,
      maximumStepCount: MAXIMUM_STEP_COUNT,
      setup,
    }),
  }
}

function findSummary(
  results: readonly PressureResult[],
  definition: SkillDefinition,
  scenario: ScenarioDefinition,
  branch: ActiveSkillBranch,
  level: 5 | 8,
  profile: PressureProfile,
): BattleExperienceSummary {
  const summary = results.find((result) =>
    result.profileId === profile.id
    && result.skillId === definition.skillId
    && result.scenario.stageId === scenario.stageId
    && result.scenario.nodeId === scenario.nodeId
    && result.branch === branch
    && result.level === level
  )?.summary

  assert.ok(summary)
  return summary
}

function createPairs(
  results: readonly PressureResult[],
  profile: PressureProfile,
  definitions: readonly SkillDefinition[],
  scenarioFilter?: ScenarioDefinition,
): readonly ComparisonPair[] {
  return definitions.flatMap((definition) =>
    definition.scenarios.flatMap((scenario) => {
      if (
        scenarioFilter
        && (
          scenario.stageId !== scenarioFilter.stageId
          || scenario.nodeId !== scenarioFilter.nodeId
        )
      ) {
        return []
      }

      return BRANCHES.map((branch) => ({
        level5: findSummary(
          results, definition, scenario, branch, 5, profile,
        ),
        level8: findSummary(
          results, definition, scenario, branch, 8, profile,
        ),
      }))
    })
  )
}

function isAcceptablePressure(
  metrics: PairMetrics,
  pairCount: number,
): boolean {
  return metrics.overwhelmedCount / Math.max(1, pairCount) <= 0.15
}

function compareRankedProfiles(
  left: RankedProfile,
  right: RankedProfile,
): number {
  const leftIsAcceptable = isAcceptablePressure(
    left.metrics,
    left.pairs.length,
  )
  const rightIsAcceptable = isAcceptablePressure(
    right.metrics,
    right.pairs.length,
  )
  const acceptableDifference = Number(rightIsAcceptable)
    - Number(leftIsAcceptable)
  const unsafePressureDifference = !leftIsAcceptable
    && !rightIsAcceptable
      ? left.metrics.overwhelmedCount
        - right.metrics.overwhelmedCount
      : 0

  return (
    acceptableDifference
    || unsafePressureDifference
    || compareMetrics(left.metrics, right.metrics)
    || left.profile.targetEnemyCount
      - right.profile.targetEnemyCount
    || right.profile.healthRatio - left.profile.healthRatio
    || right.profile.attackRatio - left.profile.attackRatio
  )
}

function rankProfiles(
  results: readonly PressureResult[],
  definitions: readonly SkillDefinition[],
  scenario?: ScenarioDefinition,
): readonly RankedProfile[] {
  return PRESSURE_PROFILES.map((profile) => {
    const pairs = createPairs(
      results,
      profile,
      definitions,
      scenario,
    )

    return {
      profile,
      pairs,
      metrics: summarizePairs(pairs),
    }
  }).sort(compareRankedProfiles)
}

function printProfile(
  label: string,
  ranked: RankedProfile,
): void {
  const { metrics, pairs, profile } = ranked

  console.log([
    label,
    `profile=${profile.id}`,
    `hp=${formatMetric(profile.healthRatio)}`,
    `atk=${formatMetric(profile.attackRatio)}`,
    `visible=${metrics.visibleCount}/${pairs.length}`,
    `focus=${metrics.focusCount}/${pairs.length}`,
    `outcomeUpgrades=${metrics.outcomeUpgrades}`,
    `overwhelmed=${metrics.overwhelmedCount}`,
    `safe=${isAcceptablePressure(metrics, pairs.length)}`,
    `enemyHPDelta=${formatMetric(metrics.averageEnemyHealthImprovement)}`,
  ].join(' | '))
}

function collectScenarios(): ReadonlyMap<string, ScenarioDefinition> {
  const scenarios = new Map<string, ScenarioDefinition>()

  for (const definition of SKILL_DEFINITIONS) {
    for (const scenario of definition.scenarios) {
      scenarios.set(
        `${scenario.stageId}:${scenario.nodeId}`,
        scenario,
      )
    }
  }

  return scenarios
}

const stages = collectStages()
const results: PressureResult[] = []

for (const profile of PRESSURE_PROFILES) {
  for (const definition of SKILL_DEFINITIONS) {
    for (const scenario of definition.scenarios) {
      for (const branch of BRANCHES) {
        for (const level of [5, 8] as const) {
          results.push(runSimulation(
            definition,
            scenario,
            branch,
            level,
            profile,
            stages,
          ))
        }
      }
    }
  }
}

console.log(`SIMULATIONS ${results.length}`)
console.log('PRESSURE PROFILE TOTALS')
for (const profile of PRESSURE_PROFILES) {
  const pairs = createPairs(
    results,
    profile,
    SKILL_DEFINITIONS,
  )
  printProfile(
    'all',
    { profile, pairs, metrics: summarizePairs(pairs) },
  )
}

console.log('BEST PROFILE BY SKILL GROUP')
for (const group of SKILL_GROUPS) {
  const definitions = SKILL_DEFINITIONS.filter((definition) =>
    group.skillIds.includes(definition.skillId)
  )
  const best = rankProfiles(results, definitions)[0]
  assert.ok(best)
  printProfile(group.id, best)
}

console.log('BEST PROFILE BY CHALLENGE')
for (const [scenarioId, scenario] of collectScenarios()) {
  const definitions = SKILL_DEFINITIONS.filter((definition) =>
    definition.scenarios.some((candidate) =>
      candidate.stageId === scenario.stageId
      && candidate.nodeId === scenario.nodeId
    )
  )
  const best = rankProfiles(results, definitions, scenario)[0]
  assert.ok(best)
  printProfile(scenarioId, best)
}

console.log('SKILLS WITH NO SAFE VISIBLE PROFILE')
for (const definition of SKILL_DEFINITIONS) {
  const ranked = rankProfiles(results, [definition])
  const safeVisible = ranked.find(({ metrics, pairs }) =>
    isAcceptablePressure(metrics, pairs.length)
    && metrics.visibleCount > 0
  )

  if (!safeVisible) {
    const displayName = ACTIVE_SKILLS.find(
      ({ id }) => id === definition.skillId,
    )?.displayName ?? definition.skillId
    console.log(displayName)
  }
}
