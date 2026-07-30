import assert from 'node:assert/strict'
import test from 'node:test'
import {
  LEVEL_CONTENT,
} from '../../../src/configs/levels/levelContent.ts'
import {
  completeExpeditionNode,
  createStageExpedition,
  selectExpeditionNode,
} from '../../../src/service/levels/levelProgress.ts'
import type {
  GeneratedStage,
} from '../../../src/service/levels/levelTypes.ts'

function createBranchingStage(): GeneratedStage {
  return {
    id: 'generated-branching-stage',
    blueprintId: 'branching-stage',
    routeTemplateId: 'branching-route',
    displayName: '分岔測試地點',
    description: '測試合法節點推進。',
    difficulty: 'low',
    warningLabel: '低',
    challengeTags: ['frontline'],
    bossDisplayName: '測試 Boss',
    rewardLabel: '測試獎勵',
    completionMoney: LEVEL_CONTENT.finalMission.completionMoney,
    entryNodeId: 'start',
    bossNodeId: 'boss',
    nodes: [
      {
        id: 'start',
        type: 'event',
        displayName: '起點',
        description: '起點事件。',
        nextNodeIds: ['safe', 'danger'],
      },
      {
        id: 'safe',
        type: 'treasure',
        displayName: '安全道路',
        description: '安全道路。',
        nextNodeIds: ['boss'],
      },
      {
        id: 'danger',
        type: 'event',
        displayName: '危險道路',
        description: '危險道路。',
        nextNodeIds: ['boss'],
      },
      {
        id: 'boss',
        type: 'boss',
        encounterTemplateId: null,
        displayName: '首領',
        description: '首領戰。',
        nextNodeIds: [],
        rewardOptionIds: [],
        encounter: {
          id: 'boss-encounter',
          displayName: '首領遭遇',
          challengeTags: ['frontline'],
          enemies: [{
            instanceId: 'boss-enemy',
            monsterId: 'moss_slime',
            positionRatio: 0.5,
            statMultiplier: 1,
            statMultipliers: {
              health: 1,
              attack: 1,
              defense: 1,
            },
            activeSkillLevel: 1,
            activeSkillBranch: null,
            passiveAbilities: [],
          }],
        },
      },
    ],
  }
}

test('opens only the configured next nodes after completing a node', () => {
  const stage = createBranchingStage()
  const initial = createStageExpedition(stage)
  const completed = completeExpeditionNode({
    expedition: initial,
    stage,
  })

  assert.equal(completed.currentNodeId, null)
  assert.deepEqual(completed.availableNodeIds, ['safe', 'danger'])
  assert.deepEqual(completed.completedNodeIds, ['start'])
})

test('rejects selecting a node outside the available branch', () => {
  const stage = createBranchingStage()
  const initial = completeExpeditionNode({
    expedition: createStageExpedition(stage),
    stage,
  })

  assert.throws(
    () => selectExpeditionNode({
      expedition: initial,
      nodeId: 'boss',
      stage,
    }),
    /boss.*not available/i,
  )
})

test('keeps expedition ability values in config instead of progress logic', () => {
  for (const ability of LEVEL_CONTENT.expeditionAbilities) {
    const modifiers: import('../../../src/service/levels/levelTypes.ts').ExpeditionStatModifiers =
      ability.statModifiers

    assert.ok(ability.displayName.length > 0)
    assert.ok(
      modifiers.attackMultiplier !== undefined
      || modifiers.healthMultiplier !== undefined
      || modifiers.defenseMultiplier !== undefined
      || modifiers.attacksPerSecondMultiplier !== undefined,
    )
  }
})
