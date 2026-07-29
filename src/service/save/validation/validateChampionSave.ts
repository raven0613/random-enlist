import type {
  CharacterGenerationConfig,
} from '../../../configs/character/characterGenerationConfig.ts'
import type {
  ChampionConfig,
} from '../../../configs/champion/championConfig.ts'
import type {
  FormationConfig,
} from '../../../configs/combat/formationConfig.ts'
import type {
  FusionConfig,
} from '../../../configs/fusion/fusionConfig.ts'
import type {
  SaveValidationIssue,
} from '../saveTypes.ts'
import {
  calculateCharacterStatInvestment,
} from '../../character/stats/characterStatAllocation.ts'
import {
  addSaveIssue,
  isRecord,
  requireArrayField,
  requireFiniteNumberField,
  requireRecordField,
  requireStringField,
} from './saveValidationHelpers.ts'

interface ChampionValidationDependencies {
  readonly characterGenerationConfig: CharacterGenerationConfig
  readonly championConfig: ChampionConfig
  readonly formationConfig: FormationConfig
  readonly fusionConfig: FusionConfig
}

function validateConfiguredId(
  record: Record<string, unknown>,
  key: string,
  path: string,
  configuredIds: ReadonlySet<string>,
  issues: SaveValidationIssue[],
): void {
  const value = requireStringField(record, key, path, issues)

  if (value !== null && !configuredIds.has(value)) {
    addSaveIssue(issues, {
      code: 'CHAMPION_CONFIG_ID_UNKNOWN',
      path: `${path}.${key}`,
      actualValue: value,
      expected: `a configured ${key}`,
    })
  }
}

function validateChampionSnapshot(
  champion: Record<string, unknown>,
  path: string,
  dependencies: ChampionValidationDependencies,
  issues: SaveValidationIssue[],
): void {
  requireStringField(champion, 'id', path, issues)
  requireStringField(champion, 'name', path, issues)
  const rulesVersion = requireFiniteNumberField(
    champion,
    'rulesVersion',
    path,
    issues,
    {
      integer: true,
      minimum: 0,
    },
  )
  requireFiniteNumberField(
    champion,
    'createdRoundSequence',
    path,
    issues,
    {
      integer: true,
      minimum: 0,
    },
  )
  requireFiniteNumberField(
    champion,
    'roundsDefended',
    path,
    issues,
    {
      integer: true,
      minimum: 0,
    },
  )

  if (
    rulesVersion !== null
    && rulesVersion !== dependencies.championConfig.rulesVersion
  ) {
    addSaveIssue(issues, {
      code: 'CHAMPION_RULES_VERSION_UNSUPPORTED',
      path: `${path}.rulesVersion`,
      actualValue: rulesVersion,
      expected:
        `champion rules ${dependencies.championConfig.rulesVersion}`,
    })
  }

  const members = requireArrayField(
    champion,
    'members',
    path,
    issues,
  )

  if (
    members !== null
    && members.length
      !== dependencies.formationConfig.maxPlayerFormationSize
  ) {
    addSaveIssue(issues, {
      code: 'CHAMPION_MEMBER_COUNT_INVALID',
      path: `${path}.members`,
      actualValue: members.length,
      expected:
        `${dependencies.formationConfig.maxPlayerFormationSize} members`,
    })
  }

  const configuredIds: Readonly<
    Record<string, ReadonlySet<string>>
  > = {
    portraitId: new Set(
      dependencies.characterGenerationConfig.portraits.map(
        ({ id }) => id,
      ),
    ),
    professionId: new Set(
      dependencies.characterGenerationConfig.professions.map(
        ({ id }) => id,
      ),
    ),
    rarity: new Set(
      dependencies.characterGenerationConfig.rarities.map(
        ({ id }) => id,
      ),
    ),
    basicAttackId: new Set(
      dependencies.characterGenerationConfig.basicAttacks.map(
        ({ id }) => id,
      ),
    ),
    activeSkillId: new Set(
      dependencies.characterGenerationConfig.activeSkills.map(
        ({ id }) => id,
      ),
    ),
    passiveAbilityId: new Set(
      dependencies.characterGenerationConfig.passiveAbilities.map(
        ({ id }) => id,
      ),
    ),
  }
  const allowedStatBudgets = new Set([
    dependencies.championConfig.standardQualityIndex,
    ...dependencies.championConfig.defaultChampion.members.map(
      (configuredMember) =>
        calculateCharacterStatInvestment(
          {
            ...configuredMember.stats,
            movementSpeed:
              dependencies.characterGenerationConfig.fixedMovementSpeed,
          },
          dependencies.characterGenerationConfig.statConfigs,
        ).total,
    ),
  ])
  const memberIds = new Set<string>()

  members?.forEach((member, index) => {
    const memberPath = `${path}.members[${index}]`
    if (!isRecord(member)) {
      addSaveIssue(issues, {
        code: 'CHAMPION_MEMBER_INVALID',
        path: memberPath,
        actualValue: member,
        expected: 'a champion member object',
      })
      return
    }
    const record = member

    const id = requireStringField(record, 'id', memberPath, issues)
    requireStringField(record, 'name', memberPath, issues)

    if (id !== null) {
      if (memberIds.has(id)) {
        addSaveIssue(issues, {
          code: 'CHAMPION_MEMBER_ID_DUPLICATE',
          path: `${memberPath}.id`,
          actualValue: id,
          expected: 'a unique champion member id',
        })
      }
      memberIds.add(id)
    }

    Object.entries(configuredIds).forEach(
      ([key, ids]) => {
        validateConfiguredId(
          record,
          key,
          memberPath,
          ids,
          issues,
        )
      },
    )

    const positionX = requireFiniteNumberField(
      record,
      'formationPositionX',
      memberPath,
      issues,
    )
    if (
      positionX !== null
      && (
        positionX < dependencies.formationConfig.minimumPositionX
        || positionX
          > dependencies.formationConfig.maximumPositionX
      )
    ) {
      addSaveIssue(issues, {
        code: 'CHAMPION_POSITION_INVALID',
        path: `${memberPath}.formationPositionX`,
        actualValue: positionX,
        expected: 'a position inside the formation bounds',
      })
    }

    const stats = requireRecordField(
      record,
      'stats',
      memberPath,
      issues,
    )
    if (stats !== null) {
      const parsedStats = {
        health: stats.health,
        attack: stats.attack,
        defense: stats.defense,
        attacksPerSecond: stats.attacksPerSecond,
        movementSpeed: stats.movementSpeed,
      }

      if (
        Object.values(parsedStats).every(
          (value) =>
            typeof value === 'number'
            && Number.isFinite(value),
        )
      ) {
        try {
          const investment = calculateCharacterStatInvestment(
            parsedStats as {
              readonly health: number
              readonly attack: number
              readonly defense: number
              readonly attacksPerSecond: number
              readonly movementSpeed: number
            },
            dependencies.characterGenerationConfig.statConfigs,
          )
          if (
            !allowedStatBudgets.has(investment.total)
            || parsedStats.movementSpeed
              !== dependencies.characterGenerationConfig.fixedMovementSpeed
          ) {
            throw new Error('Champion stat budget mismatch')
          }
        } catch {
          addSaveIssue(issues, {
            code: 'CHAMPION_STAT_INVALID',
            path: `${memberPath}.stats`,
            actualValue: stats,
            expected:
              'a legal configured champion stat allocation',
          })
        }
      } else {
        addSaveIssue(issues, {
          code: 'CHAMPION_STAT_INVALID',
          path: `${memberPath}.stats`,
          actualValue: stats,
          expected: 'finite champion stats',
        })
      }
    }

    const activeLevel = requireFiniteNumberField(
      record,
      'activeSkillLevel',
      memberPath,
      issues,
      {
        integer: true,
        minimum: 1,
      },
    )
    const passiveLevel = requireFiniteNumberField(
      record,
      'passiveAbilityLevel',
      memberPath,
      issues,
      {
        integer: true,
        minimum: 1,
      },
    )

    if (
      activeLevel !== null
      && activeLevel
        > dependencies.fusionConfig.activeSkillProgression.maximumLevel
    ) {
      addSaveIssue(issues, {
        code: 'CHAMPION_SKILL_LEVEL_INVALID',
        path: `${memberPath}.activeSkillLevel`,
        actualValue: activeLevel,
        expected: 'a configured active skill level',
      })
    }

    if (
      passiveLevel !== null
      && passiveLevel
        > dependencies.fusionConfig.passiveAbilityProgression.maximumLevel
    ) {
      addSaveIssue(issues, {
        code: 'CHAMPION_SKILL_LEVEL_INVALID',
        path: `${memberPath}.passiveAbilityLevel`,
        actualValue: passiveLevel,
        expected: 'a configured passive skill level',
      })
    }
  })
}

export function validateChampionSave(
  candidate: Record<string, unknown>,
  dependencies: ChampionValidationDependencies,
  issues: SaveValidationIssue[],
): void {
  const champion = requireRecordField(
    candidate,
    'champion',
    '$',
    issues,
  )

  if (champion !== null) {
    validateChampionSnapshot(
      champion,
      'champion',
      dependencies,
      issues,
    )
  }

  const currentRound = requireRecordField(
    candidate,
    'currentRound',
    '$',
    issues,
  )

  if (currentRound === null) {
    return
  }

  const nextChampionCandidate =
    currentRound.nextChampionCandidate

  if (nextChampionCandidate === null) {
    return
  }

  if (!isRecord(nextChampionCandidate)) {
    addSaveIssue(issues, {
      code:
        nextChampionCandidate === undefined
          ? 'SAVE_REQUIRED_FIELD_MISSING'
          : 'SAVE_FIELD_TYPE_INVALID',
      path: 'currentRound.nextChampionCandidate',
      actualValue: nextChampionCandidate,
      expected: 'null or a champion snapshot object',
    })
    return
  }

  validateChampionSnapshot(
    nextChampionCandidate,
    'currentRound.nextChampionCandidate',
    dependencies,
    issues,
  )
}
