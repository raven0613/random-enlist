import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  ActiveSkillBranch,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  simulateBattleExperience,
} from '../../../src/service/levels/balance/battleExperienceSimulation.ts'
import type {
  BattleExperienceSummary,
} from '../../../src/service/levels/balance/battleExperienceSimulation.ts'
import {
  createActiveSkillProgressionCases,
} from '../../../src/service/levels/balance/activeSkillProgressionCases.ts'
import {
  resolveActiveSkillConfig,
} from '../../../src/service/combat/skills/resolveActiveSkillConfig.ts'
import {
  collectStages,
  createAnalysisSetup,
  SKILL_DEFINITIONS,
} from '../../../scripts/balance/skillStageExperienceFixtures.ts'
import type {
  ScenarioDefinition,
  SkillDefinition,
} from '../../../scripts/balance/skillStageExperienceFixtures.ts'
import {
  hasFocusEffectChange,
  hasVisibleBattleChange,
} from '../../../scripts/balance/skillStageExperienceMetrics.ts'

const MAXIMUM_STEP_COUNT = 30_000
const ACTIVE_SKILL_BRANCHES = ['A', 'B', 'C'] as const
const ENVIRONMENTS = [
  {
    allocation: 'authored' as const,
    baselineActiveSkillLevel: 1,
    id: 'authored_allies_1',
    pressureEnemyAttackRatio: 1,
    pressureEnemyHealthRatio: 1,
  },
  {
    allocation: 10,
    baselineActiveSkillLevel: 1,
    id: 'showcase10_allies_1',
    pressureEnemyAttackRatio: 0.5,
    pressureEnemyHealthRatio: 1,
  },
  {
    allocation: 14,
    baselineActiveSkillLevel: 1,
    id: 'showcase14_allies_1',
    pressureEnemyAttackRatio: 0.4,
    pressureEnemyHealthRatio: 2,
  },
  {
    allocation: 'authored' as const,
    baselineActiveSkillLevel: 5,
    id: 'authored_allies_5',
    pressureEnemyAttackRatio: 1,
    pressureEnemyHealthRatio: 1,
  },
  {
    allocation: 10,
    baselineActiveSkillLevel: 5,
    id: 'showcase10_allies_5',
    pressureEnemyAttackRatio: 0.5,
    pressureEnemyHealthRatio: 1,
  },
  {
    allocation: 14,
    baselineActiveSkillLevel: 5,
    id: 'showcase14_allies_5',
    pressureEnemyAttackRatio: 0.4,
    pressureEnemyHealthRatio: 2,
  },
] as const

function summaryKey(
  level: number,
  branch: ActiveSkillBranch | null,
  environmentId: string,
  scenario: ScenarioDefinition,
): string {
  return [
    level,
    branch ?? 'shared',
    environmentId,
    scenario.stageId,
    scenario.nodeId,
  ].join('|')
}

function collectSummaries(
  definition: SkillDefinition,
): ReadonlyMap<string, BattleExperienceSummary> {
  const stages = collectStages()
  const summaries = new Map<string, BattleExperienceSummary>()
  const levelBranches = [
    ...[1, 2, 3, 4].map((level) => ({ level, branch: null })),
    ...(['A', 'B', 'C'] as const).flatMap((branch) =>
      [5, 6, 7, 8].map((level) => ({ level, branch }))
    ),
  ]

  for (const environment of ENVIRONMENTS) {
    for (const scenario of definition.scenarios) {
      for (const { level, branch } of levelBranches) {
        const setup = createAnalysisSetup({
          allocation: environment.allocation,
          baselineActiveSkillLevel:
            environment.baselineActiveSkillLevel,
          branch,
          definition,
          level,
          pressureEnemyAttackRatio:
            environment.pressureEnemyAttackRatio,
          pressureEnemyHealthRatio:
            environment.pressureEnemyHealthRatio,
          scenario,
          stages,
        })
        summaries.set(
          summaryKey(level, branch, environment.id, scenario),
          simulateBattleExperience({
            battleConfig: BATTLE_CONFIG,
            focusCombatantId: `player:${definition.focusMemberId}`,
            maximumStepCount: MAXIMUM_STEP_COUNT,
            setup,
          }),
        )
      }
    }
  }

  return summaries
}

for (const definition of SKILL_DEFINITIONS) {
  test(`${definition.skillId} has visible and attributable growth at every level`, () => {
    const summaries = collectSummaries(definition)
    const failures: string[] = []

    for (const comparison of createActiveSkillProgressionCases()) {
      const pairs = ENVIRONMENTS.flatMap((environment) =>
        definition.scenarios.map((scenario) => {
          const earlier = summaries.get(summaryKey(
            comparison.earlierLevel,
            comparison.earlierBranch,
            environment.id,
            scenario,
          ))
          const later = summaries.get(summaryKey(
            comparison.laterLevel,
            comparison.laterBranch,
            environment.id,
            scenario,
          ))
          assert.ok(earlier)
          assert.ok(later)
          return { earlier, later, role: scenario.role }
        })
      )
      const illuminationPairs = pairs.filter(
        ({ role }) => role === 'illumination',
      )
      const hasBattleGrowth = illuminationPairs.some(
        ({ earlier, later }) => hasVisibleBattleChange(earlier, later),
      )
      const hasSkillGrowth = illuminationPairs.some(
        ({ earlier, later }) => hasFocusEffectChange(earlier, later),
      )
      const hasAttributableBattleGrowth = illuminationPairs.some(
        ({ earlier, later }) =>
          hasVisibleBattleChange(earlier, later)
          && hasFocusEffectChange(earlier, later),
      )

      if (
        !hasBattleGrowth
        || !hasSkillGrowth
        || !hasAttributableBattleGrowth
      ) {
        failures.push([
          comparison.id,
          hasBattleGrowth ? null : 'battle',
          hasSkillGrowth ? null : 'skill',
          hasBattleGrowth
            && hasSkillGrowth
            && !hasAttributableBattleGrowth
            ? 'paired'
            : null,
        ].filter(Boolean).join(':'))
      }
    }

    assert.deepEqual(failures, [])
  })
}

test('whirlwind slash level 8 does not erase a reinforced showcase group in one execution', () => {
  const definition = SKILL_DEFINITIONS.find(
    ({ skillId }) => skillId === 'whirlwind_slash',
  )
  assert.ok(definition)
  const stages = collectStages()
  const illuminationScenarios = definition.scenarios.filter(
    ({ role }) => role === 'illumination',
  )

  for (const branch of ACTIVE_SKILL_BRANCHES) {
    for (const scenario of illuminationScenarios) {
      const setup = createAnalysisSetup({
        allocation: 14,
        baselineActiveSkillLevel: 1,
        branch,
        definition,
        level: 8,
        pressureEnemyAttackRatio: 0.4,
        pressureEnemyHealthRatio: 2,
        scenario,
        stages,
      })
      const summary = simulateBattleExperience({
        battleConfig: BATTLE_CONFIG,
        focusCombatantId: `player:${definition.focusMemberId}`,
        maximumStepCount: MAXIMUM_STEP_COUNT,
        setup,
      })

      assert.ok(
        summary.focusMaximumStepEffectiveHitCount > 0,
        `${branch} did not hit the showcase group`,
      )
      assert.ok(
        summary.focusMaximumStepDefeatCount
          < summary.focusMaximumStepEffectiveHitCount,
        `${branch} defeated every target hit by its largest execution`,
      )
    }
  }
})

test('whirlwind slash level 8 cannot fully reload inside the minimum defense wave gap', () => {
  for (const branch of ACTIVE_SKILL_BRANCHES) {
    const skill = resolveActiveSkillConfig({
      branch,
      level: 8,
      skillId: 'whirlwind_slash',
    })

    assert.ok(
      skill.cooldownSeconds
        > skill.castSeconds
          + BATTLE_CONFIG.defenseWaveEarlyArrivalDelaySeconds,
      `${branch} reloads before the next wave can arrive`,
    )
  }
})

test('guardian shield bash keeps baseline threat without competing with the damage branch', () => {
  const sharedLevel4 = resolveActiveSkillConfig({
    branch: null,
    level: 4,
    skillId: 'shield_bash',
  })
  const guardianLevel5 = resolveActiveSkillConfig({
    branch: 'B',
    level: 5,
    skillId: 'shield_bash',
  })
  const guardianLevel8 = resolveActiveSkillConfig({
    branch: 'B',
    level: 8,
    skillId: 'shield_bash',
  })
  const heavyLevel8 = resolveActiveSkillConfig({
    branch: 'A',
    level: 8,
    skillId: 'shield_bash',
  })
  const directDamageMultiplier = (
    skill: ReturnType<typeof resolveActiveSkillConfig>,
  ): number => {
    const directDamage = skill.effects.find(
      (effect) =>
        effect.type === 'damage'
        && effect.effectId === 'shield_bash_damage',
    )
    assert.ok(directDamage)
    return directDamage.damageMultiplier
  }

  assert.ok(
    directDamageMultiplier(guardianLevel5)
      >= directDamageMultiplier(sharedLevel4),
  )
  assert.ok(
    directDamageMultiplier(guardianLevel8)
      <= directDamageMultiplier(heavyLevel8) / 2,
  )

  const guardianDisplacement = guardianLevel8.effects.find(
    (effect) =>
      effect.type === 'forced_displacement'
      && effect.effectId === 'shield_bash_knockback',
  )

  assert.ok(guardianDisplacement)
  assert.equal(guardianDisplacement.collisionDamage, undefined)
})
