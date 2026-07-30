import assert from 'node:assert/strict'
import test from 'node:test'
import {
  INITIAL_ABILITY_GROWTH_MODAL_STATE,
  reduceAbilityGrowthModalState,
} from '../../../src/components/character/abilityGrowthModalState.ts'

test('opens one requested growth route and clears it when closed', () => {
  const request = {
    abilityId: 'gale_arrow',
    currentBranch: 'B',
    displayName: '疾風箭',
    kind: 'active_skill',
  } as const
  const openedState = reduceAbilityGrowthModalState(
    INITIAL_ABILITY_GROWTH_MODAL_STATE,
    {
      type: 'open',
      request,
    },
  )

  assert.deepEqual(openedState, {
    request,
  })
  assert.deepEqual(
    reduceAbilityGrowthModalState(openedState, {
      type: 'close',
    }),
    INITIAL_ABILITY_GROWTH_MODAL_STATE,
  )
})

test('replaces an open route instead of stacking another modal', () => {
  const firstState = reduceAbilityGrowthModalState(
    INITIAL_ABILITY_GROWTH_MODAL_STATE,
    {
      type: 'open',
      request: {
        abilityId: 'gale_arrow',
        currentBranch: null,
        displayName: '疾風箭',
        kind: 'active_skill',
      },
    },
  )
  const secondRequest = {
    abilityId: 'robust_physique',
    currentBranch: null,
    displayName: '強健體魄',
    kind: 'passive_ability',
  } as const

  assert.deepEqual(
    reduceAbilityGrowthModalState(firstState, {
      type: 'open',
      request: secondRequest,
    }),
    {
      request: secondRequest,
    },
  )
})
