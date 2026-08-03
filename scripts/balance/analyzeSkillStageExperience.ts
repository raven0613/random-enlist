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
  ENEMY_COUNT_TARGETS,
  SKILL_DEFINITIONS,
} from './skillStageExperienceFixtures.ts'
import type {
  ScenarioDefinition,
  SkillDefinition,
} from './skillStageExperienceFixtures.ts'
import {
  compareMetrics,
  formatMetric,
  hasFocusEffectChange,
  hasVisibleBattleChange,
  summarizePairs,
} from './skillStageExperienceMetrics.ts'
import type {
  ComparisonPair,
} from './skillStageExperienceMetrics.ts'

const MAXIMUM_STEP_COUNT = 30_000

interface SimulationResult {
  readonly allocation: 'authored' | number
  readonly branch: ActiveSkillBranch | null
  readonly level: number
  readonly scenario: ScenarioDefinition
  readonly skillId: ActiveSkillId
  readonly summary: BattleExperienceSummary
}

function runSimulation(
  definition: SkillDefinition,
  scenario: ScenarioDefinition,
  level: number,
  branch: ActiveSkillBranch | null,
  allocation: 'authored' | number,
  stages: ReadonlyMap<string, GeneratedStage>,
): SimulationResult {
  const setup = createAnalysisSetup({
    allocation,
    branch,
    definition,
    level,
    scenario,
    stages,
  })

  return {
    allocation,
    branch,
    level,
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
  results: readonly SimulationResult[],
  definition: SkillDefinition,
  scenario: ScenarioDefinition,
  branch: ActiveSkillBranch,
  level: number,
  allocation: 'authored' | number,
): BattleExperienceSummary {
  const summary = results.find((result) =>
    result.skillId === definition.skillId
    && result.branch === branch
    && result.level === level
    && result.allocation === allocation
    && result.scenario.stageId === scenario.stageId
    && result.scenario.nodeId === scenario.nodeId
  )?.summary

  assert.ok(summary)
  return summary
}

function createPairs(
  results: readonly SimulationResult[],
  definitions: readonly SkillDefinition[],
  allocation: 'authored' | number,
  branchFilter?: ActiveSkillBranch,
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

      return BRANCHES.flatMap((branch) => {
        if (branchFilter && branch !== branchFilter) return []

        return [{
          level5: findSummary(
            results,
            definition,
            scenario,
            branch,
            5,
            allocation,
          ),
          level8: findSummary(
            results,
            definition,
            scenario,
            branch,
            8,
            allocation,
          ),
        }]
      })
    })
  )
}

function printAuthoredProgression(
  results: readonly SimulationResult[],
): void {
  console.log('AUTHORED LV5->LV8')
  for (const definition of SKILL_DEFINITIONS) {
    const displayName = ACTIVE_SKILLS.find(
      ({ id }) => id === definition.skillId,
    )?.displayName ?? definition.skillId

    for (const branch of BRANCHES) {
      const pairs = createPairs(
        results,
        [definition],
        'authored',
        branch,
      )
      const metrics = summarizePairs(pairs)
      const enemyHealth5 = pairs.reduce(
        (total, { level5 }) =>
          total + level5.remainingEnemyHealthRatio,
        0,
      ) / pairs.length
      const enemyHealth8 = pairs.reduce(
        (total, { level8 }) =>
          total + level8.remainingEnemyHealthRatio,
        0,
      ) / pairs.length
      const flatSteps: string[] = []

      for (let level = 5; level < 8; level += 1) {
        const changed = definition.scenarios.some((scenario) => {
          const earlier = findSummary(
            results, definition, scenario, branch,
            level, 'authored',
          )
          const later = findSummary(
            results, definition, scenario, branch,
            level + 1, 'authored',
          )
          return hasVisibleBattleChange(earlier, later)
            || hasFocusEffectChange(earlier, later)
        })
        if (!changed) flatSteps.push(`${level}>${level + 1}`)
      }

      console.log([
        displayName,
        branch,
        `visible=${metrics.visibleCount}/${pairs.length}`,
        `focus=${metrics.focusCount}/${pairs.length}`,
        `enemyHP=${formatMetric(enemyHealth5)}>${formatMetric(enemyHealth8)}`,
        `flat=${flatSteps.join(',') || '-'}`,
      ].join(' | '))
    }
  }
}

function printEnemyCountTotals(
  results: readonly SimulationResult[],
): void {
  console.log('ENEMY COUNT TARGETS')
  for (const target of ENEMY_COUNT_TARGETS) {
    const pairs = createPairs(results, SKILL_DEFINITIONS, target)
    const metrics = summarizePairs(pairs)

    console.log([
      `target=${target}`,
      `visible=${metrics.visibleCount}/${pairs.length}`,
      `focus=${metrics.focusCount}/${pairs.length}`,
      `outcomeUpgrades=${metrics.outcomeUpgrades}`,
      `overwhelmed=${metrics.overwhelmedCount}`,
      `enemyHPDelta=${formatMetric(metrics.averageEnemyHealthImprovement)}`,
    ].join(' | '))
  }
}

function printBestTargetBySkill(
  results: readonly SimulationResult[],
): void {
  console.log('BEST TARGET BY SKILL BRANCH')
  for (const definition of SKILL_DEFINITIONS) {
    const displayName = ACTIVE_SKILLS.find(
      ({ id }) => id === definition.skillId,
    )?.displayName ?? definition.skillId

    for (const branch of BRANCHES) {
      const ranked = ENEMY_COUNT_TARGETS.map((target) => {
        const pairs = createPairs(
          results,
          [definition],
          target,
          branch,
        )
        return { target, pairs, metrics: summarizePairs(pairs) }
      }).sort((left, right) => {
        const comparison = compareMetrics(
          left.metrics,
          right.metrics,
        )
        return comparison !== 0
          ? comparison
          : left.target - right.target
      })
      const best = ranked[0]
      assert.ok(best)

      console.log([
        displayName,
        branch,
        `target=${best.target}`,
        `visible=${best.metrics.visibleCount}/${best.pairs.length}`,
        `focus=${best.metrics.focusCount}/${best.pairs.length}`,
        `outcomeUpgrades=${best.metrics.outcomeUpgrades}`,
        `overwhelmed=${best.metrics.overwhelmedCount}`,
        `enemyHPDelta=${formatMetric(best.metrics.averageEnemyHealthImprovement)}`,
      ].join(' | '))
    }
  }
}

function printBestTargetByChallenge(
  results: readonly SimulationResult[],
): void {
  console.log('BEST TARGET BY CHALLENGE')
  const scenarios = new Map<string, ScenarioDefinition>()

  for (const definition of SKILL_DEFINITIONS) {
    for (const scenario of definition.scenarios) {
      scenarios.set(
        `${scenario.stageId}:${scenario.nodeId}`,
        scenario,
      )
    }
  }

  for (const [scenarioId, scenario] of scenarios) {
    const definitions = SKILL_DEFINITIONS.filter((definition) =>
      definition.scenarios.some((candidate) =>
        candidate.stageId === scenario.stageId
        && candidate.nodeId === scenario.nodeId
      )
    )
    const ranked = ENEMY_COUNT_TARGETS.map((target) => {
      const pairs = createPairs(
        results,
        definitions,
        target,
        undefined,
        scenario,
      )
      return { target, pairs, metrics: summarizePairs(pairs) }
    }).sort((left, right) => {
      const comparison = compareMetrics(
        left.metrics,
        right.metrics,
      )
      return comparison !== 0
        ? comparison
        : left.target - right.target
    })
    const best = ranked[0]
    assert.ok(best)

    console.log([
      scenarioId,
      `target=${best.target}`,
      `visible=${best.metrics.visibleCount}/${best.pairs.length}`,
      `focus=${best.metrics.focusCount}/${best.pairs.length}`,
      `overwhelmed=${best.metrics.overwhelmedCount}`,
      `enemyHPDelta=${formatMetric(best.metrics.averageEnemyHealthImprovement)}`,
    ].join(' | '))
  }
}

const stages = collectStages()
const authoredResults: SimulationResult[] = []
const allocationResults: SimulationResult[] = []

for (const definition of SKILL_DEFINITIONS) {
  for (const scenario of definition.scenarios) {
    for (let level = 1; level <= 4; level += 1) {
      authoredResults.push(runSimulation(
        definition, scenario, level, null, 'authored', stages,
      ))
    }
    for (const branch of BRANCHES) {
      for (let level = 5; level <= 8; level += 1) {
        authoredResults.push(runSimulation(
          definition, scenario, level, branch, 'authored', stages,
        ))
      }
      for (const allocation of ENEMY_COUNT_TARGETS) {
        for (const level of [5, 8]) {
          allocationResults.push(runSimulation(
            definition,
            scenario,
            level,
            branch,
            allocation,
            stages,
          ))
        }
      }
    }
  }
}

console.log(`SIMULATIONS ${authoredResults.length + allocationResults.length}`)
printAuthoredProgression(authoredResults)
printEnemyCountTotals(allocationResults)
printBestTargetBySkill(allocationResults)
printBestTargetByChallenge(allocationResults)
