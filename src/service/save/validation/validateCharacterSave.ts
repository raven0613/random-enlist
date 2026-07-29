import type {
  CharacterGenerationConfig,
} from '../../../configs/character/characterGenerationConfig.ts'
import type {
  FusionConfig,
  SkillProgressionConfig,
} from '../../../configs/fusion/fusionConfig.ts'
import {
  calculateRarityStatBudget,
} from '../../character/stats/calculateRarityStatBudget.ts'
import {
  calculateCharacterStatInvestment,
} from '../../character/stats/characterStatAllocation.ts'
import type {
  SaveValidationIssue,
} from '../saveTypes.ts'
import {
  addSaveIssue,
  isRecord,
  requireFiniteNumberField,
  requireRecordField,
  requireStringField,
} from './saveValidationHelpers.ts'

const ACTIVE_SKILL_BRANCHES = new Set(['A', 'B', 'C'])
const ROSTER_STATUSES = new Set([
  'idle',
  'working',
  'fighting',
  'reserve',
  'training',
  'dispatching',
  'preparing_fusion',
  'recovering',
  'champion_member',
])

function validateSkillProgress(
  value: unknown,
  path: string,
  progression: SkillProgressionConfig,
  issues: SaveValidationIssue[],
  hasBranch: boolean,
): void {
  if (!isRecord(value)) {
    addSaveIssue(issues, {
      code: 'CHARACTER_SKILL_PROGRESS_INVALID',
      path,
      actualValue: value,
      expected: 'a skill progress object',
    })
    return
  }

  const level = requireFiniteNumberField(
    value,
    'level',
    path,
    issues,
    {
      integer: true,
      minimum: 1,
    },
  )
  const experience = requireFiniteNumberField(
    value,
    'experience',
    path,
    issues,
    {
      integer: true,
      minimum: 0,
    },
  )

  if (level !== null && level > progression.maximumLevel) {
    addSaveIssue(issues, {
      code: 'CHARACTER_SKILL_LEVEL_INVALID',
      path: `${path}.level`,
      actualValue: level,
      expected: `a level no higher than ${progression.maximumLevel}`,
    })
  }

  if (
    level !== null
    && experience !== null
    && level < progression.maximumLevel
  ) {
    const nextRequirement =
      progression.experienceRequiredByLevel[level - 1]

    if (
      nextRequirement === undefined
      || experience >= nextRequirement
    ) {
      addSaveIssue(issues, {
        code: 'CHARACTER_SKILL_EXPERIENCE_INVALID',
        path: `${path}.experience`,
        actualValue: experience,
        expected: `experience below the level ${level} requirement`,
      })
    }
  }

  if (
    level === progression.maximumLevel
    && experience !== null
    && experience !== 0
  ) {
    addSaveIssue(issues, {
      code: 'CHARACTER_SKILL_EXPERIENCE_INVALID',
      path: `${path}.experience`,
      actualValue: experience,
      expected: 'zero experience at maximum level',
    })
  }

  if (!hasBranch) {
    return
  }

  const branch = value.branch

  if (
    branch !== null
    && (
      typeof branch !== 'string'
      || !ACTIVE_SKILL_BRANCHES.has(branch)
    )
  ) {
    addSaveIssue(issues, {
      code: 'CHARACTER_ACTIVE_SKILL_BRANCH_INVALID',
      path: `${path}.branch`,
      actualValue: branch,
      expected: 'null, A, B, or C',
    })
  }

  if (level !== null && level < 5 && branch !== null) {
    addSaveIssue(issues, {
      code: 'CHARACTER_ACTIVE_SKILL_BRANCH_INVALID',
      path: `${path}.branch`,
      actualValue: branch,
      expected: 'null below active skill level 5',
    })
  }
}

export function validateCharacterSave(
  value: unknown,
  path: string,
  {
    characterGenerationConfig,
    fusionConfig,
  }: {
    readonly characterGenerationConfig:
      CharacterGenerationConfig
    readonly fusionConfig: FusionConfig
  },
  issues: SaveValidationIssue[],
  kind: 'candidate' | 'roster',
): string | null {
  if (!isRecord(value)) {
    addSaveIssue(issues, {
      code: 'CHARACTER_DATA_INVALID',
      path,
      actualValue: value,
      expected: 'a character object',
    })
    return null
  }

  const id = requireStringField(value, 'id', path, issues)
  requireStringField(value, 'name', path, issues)

  const allowedIds: readonly (readonly [
    string,
    ReadonlySet<string>,
  ])[] = [
    [
      'portraitId',
      new Set(
        characterGenerationConfig.portraits.map(({ id }) => id),
      ),
    ],
    [
      'professionId',
      new Set(
        characterGenerationConfig.professions.map(({ id }) => id),
      ),
    ],
    [
      'rarity',
      new Set(
        characterGenerationConfig.rarities.map(({ id }) => id),
      ),
    ],
    [
      'basicAttackId',
      new Set(
        characterGenerationConfig.basicAttacks.map(({ id }) => id),
      ),
    ],
    [
      'activeSkillId',
      new Set(
        characterGenerationConfig.activeSkills.map(({ id }) => id),
      ),
    ],
    [
      'passiveAbilityId',
      new Set(
        characterGenerationConfig.passiveAbilities.map(({ id }) =>
          id
        ),
      ),
    ],
  ] as const

  allowedIds.forEach(([key, configuredIds]) => {
    const configuredId = requireStringField(
      value,
      key,
      path,
      issues,
    )

    if (
      configuredId !== null
      && !configuredIds.has(configuredId)
    ) {
      addSaveIssue(issues, {
        code: 'CHARACTER_CONFIG_ID_UNKNOWN',
        path: `${path}.${key}`,
        actualValue: configuredId,
        expected: `a configured ${key}`,
      })
    }
  })

  const stats = requireRecordField(
    value,
    'stats',
    path,
    issues,
  )
  const rarityId = value.rarity
  const rarity = characterGenerationConfig.rarities.find(
    ({ id: configuredRarityId }) =>
      configuredRarityId === rarityId,
  )

  if (stats !== null && rarity !== undefined) {
    const parsedStats = {
      health: stats.health,
      attack: stats.attack,
      defense: stats.defense,
      attacksPerSecond: stats.attacksPerSecond,
      movementSpeed: stats.movementSpeed,
    }
    const allStatsAreNumbers = Object.values(parsedStats).every(
      (stat) => typeof stat === 'number' && Number.isFinite(stat),
    )

    if (!allStatsAreNumbers) {
      addSaveIssue(issues, {
        code: 'CHARACTER_STAT_INVALID',
        path: `${path}.stats`,
        actualValue: stats,
        expected: 'finite configured character stats',
      })
    } else {
      try {
        const investment = calculateCharacterStatInvestment(
          parsedStats as {
            readonly health: number
            readonly attack: number
            readonly defense: number
            readonly attacksPerSecond: number
            readonly movementSpeed: number
          },
          characterGenerationConfig.statConfigs,
        )
        const expectedBudget = calculateRarityStatBudget(
          rarity,
          characterGenerationConfig.raritySystem,
        )

        if (
          investment.total !== expectedBudget
          || parsedStats.movementSpeed
            !== characterGenerationConfig.fixedMovementSpeed
        ) {
          throw new Error('Character stat budget mismatch')
        }
      } catch {
        addSaveIssue(issues, {
          code: 'CHARACTER_STAT_INVALID',
          path: `${path}.stats`,
          actualValue: stats,
          expected: `a legal ${rarity.id} stat allocation`,
        })
      }
    }
  }

  validateSkillProgress(
    value.activeSkillProgress,
    `${path}.activeSkillProgress`,
    fusionConfig.activeSkillProgression,
    issues,
    true,
  )
  validateSkillProgress(
    value.passiveAbilityProgress,
    `${path}.passiveAbilityProgress`,
    fusionConfig.passiveAbilityProgression,
    issues,
    false,
  )
  requireFiniteNumberField(
    value,
    'lifetimeFusionExperienceReceived',
    path,
    issues,
    {
      integer: true,
      minimum: 0,
    },
  )

  if (kind === 'candidate') {
    if (
      value.status !== 'candidate'
      || value.recruitedAtRoundSeconds !== null
      || value.idleSinceRoundSeconds !== null
    ) {
      addSaveIssue(issues, {
        code: 'CANDIDATE_STATE_INVALID',
        path,
        actualValue: value.status,
        expected:
          'candidate status with null recruitment timestamps',
      })
    }
  } else {
    if (
      typeof value.status !== 'string'
      || !ROSTER_STATUSES.has(value.status)
    ) {
      addSaveIssue(issues, {
        code: 'ROSTER_STATUS_INVALID',
        path: `${path}.status`,
        actualValue: value.status,
        expected: 'a non-candidate roster status',
      })
    }
    requireFiniteNumberField(
      value,
      'recruitedAtRoundSeconds',
      path,
      issues,
      {
        minimum: 0,
      },
    )
    if (
      value.idleSinceRoundSeconds !== null
      && (
        typeof value.idleSinceRoundSeconds !== 'number'
        || !Number.isFinite(value.idleSinceRoundSeconds)
        || value.idleSinceRoundSeconds < 0
      )
    ) {
      addSaveIssue(issues, {
        code: 'ROSTER_IDLE_TIME_INVALID',
        path: `${path}.idleSinceRoundSeconds`,
        actualValue: value.idleSinceRoundSeconds,
        expected: 'null or a finite non-negative round time',
      })
    }
  }

  return id
}
