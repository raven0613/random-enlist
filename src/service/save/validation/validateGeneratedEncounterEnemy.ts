import type {
  SaveValidationIssue,
} from '../saveTypes.ts'
import {
  addSaveIssue,
  isRecord,
  requireArrayField,
  requireFiniteNumberField,
  requireRecordField,
  requireStringField,
} from './saveValidationHelpers.ts'

export function validateGeneratedEncounterEnemy(
  enemy: unknown,
  enemyPath: string,
  issues: SaveValidationIssue[],
): void {
  if (!isRecord(enemy)) {
    addSaveIssue(issues, {
      severity: 'error',
      code: 'LEVEL_ENEMY_INVALID',
      path: enemyPath,
      actualValue: enemy,
      expected: 'an encounter enemy object',
    })
    return
  }

  requireStringField(
    enemy,
    'instanceId',
    enemyPath,
    issues,
  )
  requireStringField(
    enemy,
    'monsterId',
    enemyPath,
    issues,
  )
  requireFiniteNumberField(
    enemy,
    'positionRatio',
    enemyPath,
    issues,
  )
  requireFiniteNumberField(
    enemy,
    'statMultiplier',
    enemyPath,
    issues,
    {
      minimum: 0,
    },
  )

  if ('statMultipliers' in enemy) {
    const statMultipliers = requireRecordField(
      enemy,
      'statMultipliers',
      enemyPath,
      issues,
    )

    for (const statName of [
      'health',
      'attack',
      'defense',
    ] as const) {
      if (statMultipliers) {
        requireFiniteNumberField(
          statMultipliers,
          statName,
          `${enemyPath}.statMultipliers`,
          issues,
          {
            minimum: Number.EPSILON,
          },
        )
      }
    }
  }

  requireFiniteNumberField(
    enemy,
    'activeSkillLevel',
    enemyPath,
    issues,
    {
      integer: true,
      minimum: 1,
    },
  )
  requireArrayField(
    enemy,
    'passiveAbilities',
    enemyPath,
    issues,
  )
}
