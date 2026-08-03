import assert from 'node:assert/strict'
import {
  ACTIVE_SKILL_DEFINITIONS,
  ACTIVE_SKILLS,
} from '../../src/configs/combat/activeSkills.ts'
import type {
  ActiveSkillBranch,
  ActiveSkillDefinition,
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
import {
  createActiveSkillCounterfactual,
} from '../../src/service/levels/balance/createActiveSkillCounterfactual.ts'
import type {
  ActiveSkillCounterfactualProfile,
} from '../../src/service/levels/balance/createActiveSkillCounterfactual.ts'
import {
  createActiveSkillProgressionCases,
} from '../../src/service/levels/balance/activeSkillProgressionCases.ts'
import type {
  ActiveSkillProgressionCase,
} from '../../src/service/levels/balance/activeSkillProgressionCases.ts'
import type {
  GeneratedStage,
} from '../../src/service/levels/levelTypes.ts'
import {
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
interface CounterfactualDefinition {
  readonly id: string
  readonly profile: ActiveSkillCounterfactualProfile
}
interface EnvironmentDefinition {
  readonly allocation: 'authored' | number
  readonly id: 'authored' | 'showcase10'
  readonly pressureEnemyAttackRatio: number
  readonly pressureEnemyHealthRatio: number
}
interface CandidateEvaluation {
  readonly candidate: CounterfactualDefinition
  readonly metrics: PairMetrics
}

const COUNTERFACTUALS = [
  { id: 'mag125', profile: { type: 'magnitude', ratio: 1.25 } },
  { id: 'mag150', profile: { type: 'magnitude', ratio: 1.5 } },
  { id: 'mag200', profile: { type: 'magnitude', ratio: 2 } },
  { id: 'mag300', profile: { type: 'magnitude', ratio: 3 } },
  { id: 'cad85', profile: { type: 'cadence', ratio: 0.85 } },
  { id: 'cad70', profile: { type: 'cadence', ratio: 0.7 } },
  { id: 'cad50', profile: { type: 'cadence', ratio: 0.5 } },
  {
    id: 'coverage1',
    profile: { type: 'coverage', ratio: 1.35, countIncrease: 1 },
  },
  {
    id: 'coverage2',
    profile: { type: 'coverage', ratio: 1.75, countIncrease: 2 },
  },
  { id: 'control150', profile: { type: 'control', ratio: 1.5 } },
  { id: 'control200', profile: { type: 'control', ratio: 2 } },
  { id: 'unconditional', profile: { type: 'unconditional' } },
  {
    id: 'requirements',
    profile: { type: 'requirements', countReduction: 1 },
  },
] as const satisfies readonly CounterfactualDefinition[]
const ENVIRONMENTS = [
  {
    id: 'authored',
    allocation: 'authored',
    pressureEnemyAttackRatio: 1,
    pressureEnemyHealthRatio: 1,
  },
  {
    id: 'showcase10',
    allocation: 10,
    pressureEnemyAttackRatio: 0.5,
    pressureEnemyHealthRatio: 1,
  },
] as const satisfies readonly EnvironmentDefinition[]
const mutableDefinitions = ACTIVE_SKILL_DEFINITIONS as unknown as ActiveSkillDefinition[]
function withTemporaryDefinition<T>(
  definition: ActiveSkillDefinition,
  run: () => T,
): T {
  const definitionIndex = mutableDefinitions.findIndex(
    ({ id }) => id === definition.id,
  )
  if (definitionIndex < 0) {
    throw new Error(`Cannot install counterfactual for ${definition.id}`)
  }
  const original = mutableDefinitions[definitionIndex]
  assert.ok(original)
  mutableDefinitions[definitionIndex] = definition

  try {
    return run()
  } finally {
    mutableDefinitions[definitionIndex] = original
  }
}
function getActiveDefinition(
  analysisDefinition: SkillDefinition,
): ActiveSkillDefinition {
  const definition = ACTIVE_SKILLS.find(
    ({ id }) => id === analysisDefinition.skillId,
  )
  assert.ok(definition)
  return definition
}
function scenarioKey(scenario: ScenarioDefinition): string {
  return `${scenario.stageId}:${scenario.nodeId}`
}
function baselineKey(
  level: number,
  branch: ActiveSkillBranch | null,
  environmentId: EnvironmentDefinition['id'],
  scenario: ScenarioDefinition,
): string {
  return [level, branch ?? 'shared', environmentId, scenarioKey(scenario)]
    .join('|')
}
function candidateKey(
  progressionId: string,
  candidateId: string,
  environmentId: EnvironmentDefinition['id'],
  scenario: ScenarioDefinition,
): string {
  return [progressionId, candidateId, environmentId, scenarioKey(scenario)]
    .join('|')
}
function simulate({
  analysisDefinition,
  branch,
  environment,
  level,
  scenario,
  stages,
}: {
  readonly analysisDefinition: SkillDefinition
  readonly branch: ActiveSkillBranch | null
  readonly environment: EnvironmentDefinition
  readonly level: number
  readonly scenario: ScenarioDefinition
  readonly stages: ReadonlyMap<string, GeneratedStage>
}): BattleExperienceSummary {
  return simulateBattleExperience({
    battleConfig: BATTLE_CONFIG,
    focusCombatantId: `player:${analysisDefinition.focusMemberId}`,
    maximumStepCount: MAXIMUM_STEP_COUNT,
    setup: createAnalysisSetup({
      allocation: environment.allocation,
      branch,
      definition: analysisDefinition,
      level,
      pressureEnemyAttackRatio: environment.pressureEnemyAttackRatio,
      pressureEnemyHealthRatio: environment.pressureEnemyHealthRatio,
      scenario,
      stages,
    }),
  })
}

function collectBaselineResults(
  analysisDefinition: SkillDefinition,
  stages: ReadonlyMap<string, GeneratedStage>,
): ReadonlyMap<string, BattleExperienceSummary> {
  const results = new Map<string, BattleExperienceSummary>()
  const levels = [
    ...[1, 2, 3, 4].map((level) => ({ level, branch: null })),
    ...(['A', 'B', 'C'] as const).flatMap((branch) =>
      [5, 6, 7, 8].map((level) => ({ level, branch }))
    ),
  ]

  for (const environment of ENVIRONMENTS) {
    for (const scenario of analysisDefinition.scenarios) {
      for (const { level, branch } of levels) {
        results.set(
          baselineKey(level, branch, environment.id, scenario),
          simulate({
            analysisDefinition,
            branch,
            environment,
            level,
            scenario,
            stages,
          }),
        )
      }
    }
  }

  return results
}

function collectCandidateResults(
  activeDefinition: ActiveSkillDefinition,
  analysisDefinition: SkillDefinition,
  progressionCases: readonly ActiveSkillProgressionCase[],
  stages: ReadonlyMap<string, GeneratedStage>,
): ReadonlyMap<string, BattleExperienceSummary> {
  const results = new Map<string, BattleExperienceSummary>()

  for (const progression of progressionCases) {
    if (progression.span !== 'adjacent') continue
    for (const candidate of COUNTERFACTUALS) {
      const counterfactual = createActiveSkillCounterfactual({
        branch: progression.branch ?? 'A',
        definition: activeDefinition,
        level: progression.laterLevel,
        profile: candidate.profile,
      })
      for (const environment of ENVIRONMENTS) {
        for (const scenario of analysisDefinition.scenarios) {
          const summary = withTemporaryDefinition(counterfactual, () =>
            simulate({
              analysisDefinition,
              branch: progression.laterBranch,
              environment,
              level: progression.laterLevel,
              scenario,
              stages,
            })
          )
          results.set(
            candidateKey(
              progression.id,
              candidate.id,
              environment.id,
              scenario,
            ),
            summary,
          )
        }
      }
    }
  }

  return results
}

function getSummary(
  summaries: ReadonlyMap<string, BattleExperienceSummary>,
  key: string,
): BattleExperienceSummary {
  const summary = summaries.get(key)
  assert.ok(summary, `Missing simulation summary ${key}`)
  return summary
}

function createPairs(
  progression: ActiveSkillProgressionCase,
  definition: SkillDefinition,
  baselineResults: ReadonlyMap<string, BattleExperienceSummary>,
  candidateResults: ReadonlyMap<string, BattleExperienceSummary>,
  environmentId?: EnvironmentDefinition['id'],
  candidateId?: string,
): readonly ComparisonPair[] {
  const environments = environmentId
    ? ENVIRONMENTS.filter(({ id }) => id === environmentId)
    : ENVIRONMENTS

  return environments.flatMap((environment) =>
    definition.scenarios.map((scenario) => ({
      level5: getSummary(
        baselineResults,
        baselineKey(
          progression.earlierLevel,
          progression.earlierBranch,
          environment.id,
          scenario,
        ),
      ),
      level8: candidateId
        ? getSummary(
            candidateResults,
            candidateKey(
              progression.id,
              candidateId,
              environment.id,
              scenario,
            ),
          )
        : getSummary(
            baselineResults,
            baselineKey(
              progression.laterLevel,
              progression.laterBranch,
              environment.id,
              scenario,
            ),
          ),
    }))
  )
}

function formatMetrics(metrics: PairMetrics, total: number): string {
  return [
    `v=${metrics.visibleCount}/${total}`,
    `f=${metrics.focusCount}/${total}`,
    `o=${metrics.outcomeUpgrades}`,
    `hp=${formatMetric(metrics.averageEnemyHealthImprovement)}`,
  ].join(',')
}

function formatEnvironmentMetrics(
  progression: ActiveSkillProgressionCase,
  definition: SkillDefinition,
  baselineResults: ReadonlyMap<string, BattleExperienceSummary>,
  candidateResults: ReadonlyMap<string, BattleExperienceSummary>,
  candidateId?: string,
): string {
  return ENVIRONMENTS.map((environment) => {
    const pairs = createPairs(
      progression,
      definition,
      baselineResults,
      candidateResults,
      environment.id,
      candidateId,
    )
    return `${environment.id}:${formatMetrics(summarizePairs(pairs), pairs.length)}`
  }).join(' / ')
}

function total(
  summaries: readonly BattleExperienceSummary[],
  select: (summary: BattleExperienceSummary) => number,
): number {
  return summaries.reduce((sum, summary) => sum + select(summary), 0)
}

function formatBaselineTrace(
  progression: ActiveSkillProgressionCase,
  definition: SkillDefinition,
  baselineResults: ReadonlyMap<string, BattleExperienceSummary>,
): string {
  const before = definition.scenarios.map((scenario) => getSummary(
    baselineResults,
    baselineKey(
      progression.earlierLevel,
      progression.earlierBranch,
      'authored',
      scenario,
    ),
  ))
  const after = definition.scenarios.map((scenario) => getSummary(
    baselineResults,
    baselineKey(
      progression.laterLevel,
      progression.laterBranch,
      'authored',
      scenario,
    ),
  ))
  const pair = (
    select: (summary: BattleExperienceSummary) => number,
  ) => `${formatMetric(total(before, select))}>${formatMetric(total(after, select))}`

  return [
    `cast=${pair((summary) => summary.focusSkillCastCount)}`,
    `hit=${pair((summary) => summary.focusSkillEffectiveHitCount)}`,
    `dmg=${pair((summary) => summary.focusSkillDamage)}`,
    `kill=${pair((summary) => summary.focusSkillDefeatCount)}`,
    `heal=${pair((summary) => summary.focusHealing)}`,
    `shield=${pair((summary) => summary.focusShieldApplied)}`,
    `move=${pair((summary) => summary.focusForcedDisplacementDistance)}`,
    `status=${pair((summary) => summary.focusStatusApplicationCount)}`,
    `allyCast=${pair((summary) => summary.otherPlayerSkillCastCount)}`,
    `enemyAct=${pair((summary) =>
      summary.enemySkillCastCount + summary.enemyBasicAttackCount
    )}`,
    `taken=${pair((summary) => summary.playerDamageTaken)}`,
  ].join(',')
}

function rankCandidates(
  progression: ActiveSkillProgressionCase,
  definition: SkillDefinition,
  baselineResults: ReadonlyMap<string, BattleExperienceSummary>,
  candidateResults: ReadonlyMap<string, BattleExperienceSummary>,
): readonly CandidateEvaluation[] {
  const baselineMetrics = summarizePairs(createPairs(
    progression,
    definition,
    baselineResults,
    candidateResults,
  ))

  return COUNTERFACTUALS.map((candidate) => ({
    candidate,
    metrics: summarizePairs(createPairs(
      progression,
      definition,
      baselineResults,
      candidateResults,
      undefined,
      candidate.id,
    )),
  })).filter(({ metrics }) =>
    compareMetrics(baselineMetrics, metrics) > 0
  ).sort((left, right) =>
    compareMetrics(left.metrics, right.metrics)
  )
}

function printSkillProgression(
  analysisDefinition: SkillDefinition,
  stages: ReadonlyMap<string, GeneratedStage>,
): number {
  const activeDefinition = getActiveDefinition(analysisDefinition)
  const progressionCases = createActiveSkillProgressionCases()
  const baselineResults = collectBaselineResults(analysisDefinition, stages)
  const candidateResults = collectCandidateResults(
    activeDefinition,
    analysisDefinition,
    progressionCases,
    stages,
  )

  for (const progression of progressionCases) {
    const baseline = formatEnvironmentMetrics(
      progression,
      analysisDefinition,
      baselineResults,
      candidateResults,
    )
    const recommendations = progression.span === 'adjacent'
      ? rankCandidates(
          progression,
          analysisDefinition,
          baselineResults,
          candidateResults,
        ).slice(0, 3).map(({ candidate, metrics }) =>
          `${candidate.id}(${formatMetrics(metrics, 6)})`
        ).join(';') || '-'
      : '-'

    console.log([
      progression.span === 'adjacent' ? 'STEP' : 'LONG',
      activeDefinition.displayName,
      progression.id,
      `base=${baseline}`,
      `best=${recommendations}`,
      `trace=${formatBaselineTrace(
        progression,
        analysisDefinition,
        baselineResults,
      )}`,
    ].join(' | '))
  }

  return baselineResults.size + candidateResults.size
}

const stages = collectStages()
const requestedSkillId = process.argv[2]
let simulationCount = 0

console.log('LEGEND v=battle-visible, f=focus-effect, o=defeat-to-victory, hp=average enemy-health improvement')
console.log('CANDIDATES mag=effect magnitude; cad=cooldown/cast ratio; coverage=radius/targets; control=duration/displacement; unconditional=remove cast/effect conditions; requirements=reduce status-category requirement')

for (const analysisDefinition of SKILL_DEFINITIONS) {
  if (
    requestedSkillId
    && analysisDefinition.skillId !== requestedSkillId
  ) {
    continue
  }
  simulationCount += printSkillProgression(analysisDefinition, stages)
}

console.log(`SIMULATIONS ${simulationCount}`)
