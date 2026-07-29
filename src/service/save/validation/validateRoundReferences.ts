import type {
  FormationConfig,
} from '../../../configs/combat/formationConfig.ts'
import type {
  LevelContentConfig,
} from '../../levels/levelTypes.ts'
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

function validateFormation(
  value: unknown,
  path: string,
  characterIds: ReadonlySet<string>,
  config: FormationConfig,
  issues: SaveValidationIssue[],
  allowMissingCharacters: boolean,
): void {
  if (!isRecord(value)) {
    addSaveIssue(issues, {
      code: 'FORMATION_INVALID',
      path,
      actualValue: value,
      expected: 'a formation object',
    })
    return
  }

  requireStringField(value, 'id', path, issues)
  requireStringField(value, 'name', path, issues)
  const slots = requireArrayField(value, 'slots', path, issues)

  if (slots === null) {
    return
  }

  if (slots.length !== config.maxPlayerFormationSize) {
    addSaveIssue(issues, {
      code: 'FORMATION_SIZE_INVALID',
      path: `${path}.slots`,
      actualValue: slots.length,
      expected: `${config.maxPlayerFormationSize} slots`,
    })
  }

  const assignedIds = new Set<string>()

  slots.forEach((slot, index) => {
    const slotPath = `${path}.slots[${index}]`

    if (!isRecord(slot)) {
      addSaveIssue(issues, {
        code: 'FORMATION_SLOT_INVALID',
        path: slotPath,
        actualValue: slot,
        expected: 'a formation slot object',
      })
      return
    }

    requireStringField(slot, 'slotId', slotPath, issues)
    const positionX = requireFiniteNumberField(
      slot,
      'positionX',
      slotPath,
      issues,
    )

    if (
      positionX !== null
      && (
        positionX < config.minimumPositionX
        || positionX > config.maximumPositionX
      )
    ) {
      addSaveIssue(issues, {
        code: 'FORMATION_POSITION_INVALID',
        path: `${slotPath}.positionX`,
        actualValue: positionX,
        expected:
          `${config.minimumPositionX} through ${config.maximumPositionX}`,
      })
    }

    const characterId = slot.characterId

    if (characterId === null) {
      return
    }

    if (typeof characterId !== 'string') {
      addSaveIssue(issues, {
        code: 'FORMATION_MEMBER_INVALID',
        path: `${slotPath}.characterId`,
        actualValue: characterId,
        expected: 'null or a character id',
      })
      return
    }

    if (assignedIds.has(characterId)) {
      addSaveIssue(issues, {
        code: 'FORMATION_MEMBER_DUPLICATE',
        path: `${slotPath}.characterId`,
        actualValue: characterId,
        expected: 'a character assigned once per formation',
      })
    }
    assignedIds.add(characterId)

    if (!allowMissingCharacters && !characterIds.has(characterId)) {
      addSaveIssue(issues, {
        code: 'FORMATION_MEMBER_NOT_FOUND',
        path: `${slotPath}.characterId`,
        actualValue: characterId,
        expected: 'an existing roster character id',
      })
    }
  })
}

function validateStage(
  value: unknown,
  path: string,
  stageIds: Set<string>,
  nodeIdsByStage: Map<string, Set<string>>,
  issues: SaveValidationIssue[],
): void {
  if (!isRecord(value)) {
    addSaveIssue(issues, {
      code: 'LEVEL_STAGE_INVALID',
      path,
      actualValue: value,
      expected: 'a generated stage object',
    })
    return
  }

  const stageId = requireStringField(value, 'id', path, issues)
  const nodes = requireArrayField(value, 'nodes', path, issues)
  const requiredTextFields = [
    'blueprintId',
    'displayName',
    'description',
    'warningLabel',
    'bossDisplayName',
    'rewardLabel',
    'entryNodeId',
    'bossNodeId',
  ]
  requiredTextFields.forEach((key) => {
    requireStringField(value, key, path, issues)
  })
  requireFiniteNumberField(
    value,
    'completionMoney',
    path,
    issues,
    {
      minimum: 0,
    },
  )
  requireArrayField(value, 'challengeTags', path, issues)

  if (
    !new Set(['low', 'medium', 'high', 'final']).has(
      String(value.difficulty),
    )
  ) {
    addSaveIssue(issues, {
      code: 'LEVEL_DIFFICULTY_INVALID',
      path: `${path}.difficulty`,
      actualValue: value.difficulty,
      expected: 'a supported level difficulty',
    })
  }

  if (stageId === null || nodes === null) {
    return
  }

  if (stageIds.has(stageId)) {
    addSaveIssue(issues, {
      code: 'LEVEL_STAGE_ID_DUPLICATE',
      path: `${path}.id`,
      actualValue: stageId,
      expected: 'a unique stage id',
    })
  }
  stageIds.add(stageId)

  const nodeIds = new Set<string>()
  nodes.forEach((node, index) => {
    const nodePath = `${path}.nodes[${index}]`

    if (!isRecord(node)) {
      addSaveIssue(issues, {
        code: 'LEVEL_NODE_INVALID',
        path: nodePath,
        actualValue: node,
        expected: 'a generated level node',
      })
      return
    }

    const nodeId = requireStringField(
      node,
      'id',
      nodePath,
      issues,
    )
    requireArrayField(node, 'nextNodeIds', nodePath, issues)
    requireStringField(node, 'displayName', nodePath, issues)
    requireStringField(node, 'description', nodePath, issues)

    const nodeTypes = new Set([
      'combat',
      'elite',
      'event',
      'treasure',
      'boss',
    ])
    if (
      typeof node.type !== 'string'
      || !nodeTypes.has(node.type)
    ) {
      addSaveIssue(issues, {
        code: 'LEVEL_NODE_TYPE_INVALID',
        path: `${nodePath}.type`,
        actualValue: node.type,
        expected: 'a supported level node type',
      })
    }

    if (
      node.type === 'combat'
      || node.type === 'elite'
      || node.type === 'boss'
    ) {
      const encounter = requireRecordField(
        node,
        'encounter',
        nodePath,
        issues,
      )
      requireArrayField(
        node,
        'rewardOptionIds',
        nodePath,
        issues,
      )

      if (encounter !== null) {
        requireStringField(
          encounter,
          'id',
          `${nodePath}.encounter`,
          issues,
        )
        requireStringField(
          encounter,
          'displayName',
          `${nodePath}.encounter`,
          issues,
        )
        requireArrayField(
          encounter,
          'challengeTags',
          `${nodePath}.encounter`,
          issues,
        )
        const enemies = requireArrayField(
          encounter,
          'enemies',
          `${nodePath}.encounter`,
          issues,
        )

        enemies?.forEach((enemy, enemyIndex) => {
          const enemyPath =
            `${nodePath}.encounter.enemies[${enemyIndex}]`

          if (!isRecord(enemy)) {
            addSaveIssue(issues, {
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
        })
      }
    }

    if (nodeId !== null) {
      if (nodeIds.has(nodeId)) {
        addSaveIssue(issues, {
          code: 'LEVEL_NODE_ID_DUPLICATE',
          path: `${nodePath}.id`,
          actualValue: nodeId,
          expected: 'a unique node id within its stage',
        })
      }
      nodeIds.add(nodeId)
    }
  })

  const entryNodeId = value.entryNodeId
  const bossNodeId = value.bossNodeId

  ;[
    ['entryNodeId', entryNodeId],
    ['bossNodeId', bossNodeId],
  ].forEach(([key, nodeId]) => {
    if (
      typeof nodeId === 'string'
      && !nodeIds.has(nodeId)
    ) {
      addSaveIssue(issues, {
        code: 'LEVEL_STAGE_NODE_NOT_FOUND',
        path: `${path}.${key}`,
        actualValue: nodeId,
        expected: 'a node id within this stage',
      })
    }
  })
  nodeIdsByStage.set(stageId, nodeIds)
}

export interface RoundReferenceIndex {
  readonly stageIds: ReadonlySet<string>
  readonly nodeIdsByStage: ReadonlyMap<string, ReadonlySet<string>>
}

export function validateRoundReferences(
  round: Record<string, unknown>,
  characterIds: ReadonlySet<string>,
  formationConfig: FormationConfig,
  levelContent: LevelContentConfig,
  issues: SaveValidationIssue[],
): RoundReferenceIndex {
  validateFormation(
    round.currentFormation,
    'currentRound.currentFormation',
    characterIds,
    formationConfig,
    issues,
    false,
  )

  const templates = requireArrayField(
    round,
    'formationTemplates',
    'currentRound',
    issues,
  )

  if (
    templates !== null
    && templates.length > formationConfig.maxFormationTemplateCount
  ) {
    addSaveIssue(issues, {
      code: 'FORMATION_TEMPLATE_CAPACITY_EXCEEDED',
      path: 'currentRound.formationTemplates',
      actualValue: templates.length,
      expected:
        `at most ${formationConfig.maxFormationTemplateCount} templates`,
    })
  }

  templates?.forEach((template, index) => {
    validateFormation(
      template,
      `currentRound.formationTemplates[${index}]`,
      characterIds,
      formationConfig,
      issues,
      true,
    )
  })

  const roundMap = requireRecordField(
    round,
    'roundMap',
    'currentRound',
    issues,
  )
  const stageIds = new Set<string>()
  const nodeIdsByStage = new Map<string, Set<string>>()

  if (roundMap === null) {
    return {
      stageIds,
      nodeIdsByStage,
    }
  }

  const rulesVersion = requireStringField(
    roundMap,
    'rulesVersion',
    'currentRound.roundMap',
    issues,
  )

  if (
    rulesVersion !== null
    && rulesVersion !== levelContent.rules.rulesVersion
  ) {
    addSaveIssue(issues, {
      code: 'LEVEL_RULES_VERSION_UNSUPPORTED',
      path: 'currentRound.roundMap.rulesVersion',
      actualValue: rulesVersion,
      expected:
        `supported level rules ${levelContent.rules.rulesVersion}`,
    })
  }

  const sideStages = requireArrayField(
    roundMap,
    'sideStages',
    'currentRound.roundMap',
    issues,
  )
  sideStages?.forEach((stage, index) => {
    validateStage(
      stage,
      `currentRound.roundMap.sideStages[${index}]`,
      stageIds,
      nodeIdsByStage,
      issues,
    )
  })

  validateStage(
    roundMap.finalStage,
    'currentRound.roundMap.finalStage',
    stageIds,
    nodeIdsByStage,
    issues,
  )

  return {
    stageIds,
    nodeIdsByStage,
  }
}
