import assert from 'node:assert/strict'
import test from 'node:test'
import {
  FORMATION_CONFIG,
} from '../../src/configs/combat/formationConfig.ts'
import {
  assignFormationMember,
  renameFormation,
} from '../../src/service/combat/formation/formationOperations.ts'
import {
  createTestRoundStore,
} from './roundStoreTestFactory.ts'

test('starts a round with empty config-driven formation data', () => {
  const state = createTestRoundStore().getState()

  assert.equal(state.isFormationOverlayOpen, false)
  assert.equal(
    state.currentFormation.name,
    FORMATION_CONFIG.defaultCurrentFormationName,
  )
  assert.equal(
    state.currentFormation.slots.length,
    FORMATION_CONFIG.maxPlayerFormationSize,
  )
  assert.deepEqual(state.formationTemplates, [])
})

test('opens and cancels formation editing without changing saved data', () => {
  const store = createTestRoundStore()
  const currentFormation = store.getState().currentFormation
  const formationTemplates = store.getState().formationTemplates

  store.getState().openFormationOverlay()
  assert.equal(store.getState().isFormationOverlayOpen, true)

  store.getState().closeFormationOverlay()

  assert.equal(store.getState().isFormationOverlayOpen, false)
  assert.equal(store.getState().currentFormation, currentFormation)
  assert.equal(store.getState().formationTemplates, formationTemplates)
})

test('commits only the valid current formation and closes the overlay', () => {
  const store = createTestRoundStore()
  const assignResult = assignFormationMember({
    characterId: 'character-1',
    config: FORMATION_CONFIG,
    formation: store.getState().currentFormation,
  })

  assert.equal(assignResult.ok, true)

  if (!assignResult.ok) {
    return
  }

  const currentFormation = renameFormation(
    assignResult.formation,
    '前線隊',
  )

  store.getState().openFormationOverlay()
  const commitResult = store
    .getState()
    .commitCurrentFormation(currentFormation)

  assert.deepEqual(commitResult, {
    ok: true,
  })
  assert.equal(store.getState().isFormationOverlayOpen, false)
  assert.deepEqual(store.getState().currentFormation, currentFormation)
  assert.deepEqual(store.getState().formationTemplates, [])
})

test('rejects an invalid current formation without changing saved data', () => {
  const store = createTestRoundStore()
  const currentFormation = store.getState().currentFormation
  const occupiedCharacterId = 'duplicate-character'
  const invalidFormation = {
    ...currentFormation,
    slots: currentFormation.slots.map((slot, slotIndex) => ({
      ...slot,
      characterId: slotIndex < 2 ? occupiedCharacterId : null,
    })),
  }

  const result = store
    .getState()
    .commitCurrentFormation(invalidFormation)

  assert.deepEqual(result, {
    ok: false,
    reason: 'duplicate_character',
  })
  assert.equal(store.getState().currentFormation, currentFormation)
  assert.equal(store.getState().isFormationOverlayOpen, false)
})

test('keeps a saved template after closing without committing the current formation', () => {
  const store = createTestRoundStore()
  const savedCurrentFormation = store.getState().currentFormation
  const assignResult = assignFormationMember({
    characterId: 'character-1',
    config: FORMATION_CONFIG,
    formation: savedCurrentFormation,
  })

  assert.equal(assignResult.ok, true)

  if (!assignResult.ok) {
    return
  }

  const draftFormation = renameFormation(
    assignResult.formation,
    '尚未確認的先遣隊',
  )

  store.getState().openFormationOverlay()
  const saveResult = store
    .getState()
    .saveCurrentFormationAsTemplate(draftFormation)

  assert.equal(saveResult.ok, true)
  store.getState().closeFormationOverlay()
  store.getState().openFormationOverlay()

  assert.equal(
    store.getState().currentFormation,
    savedCurrentFormation,
  )
  assert.equal(store.getState().formationTemplates.length, 1)
  assert.equal(
    store.getState().formationTemplates[0]?.name,
    draftFormation.name,
  )
})

test('committing the current formation does not rewrite saved templates', () => {
  const store = createTestRoundStore()
  const firstDraft = renameFormation(
    store.getState().currentFormation,
    '範本來源',
  )

  assert.equal(
    store.getState().saveCurrentFormationAsTemplate(firstDraft).ok,
    true,
  )

  const savedTemplates = store.getState().formationTemplates
  const nextCurrentFormation = renameFormation(
    store.getState().currentFormation,
    '正式現正編隊',
  )

  assert.deepEqual(
    store
      .getState()
      .commitCurrentFormation(nextCurrentFormation),
    {
      ok: true,
    },
  )
  assert.equal(store.getState().formationTemplates, savedTemplates)
})

test('does not save an invalid current formation as a template', () => {
  const store = createTestRoundStore()
  const currentFormation = store.getState().currentFormation
  const invalidFormation = {
    ...currentFormation,
    slots: currentFormation.slots.map((slot, slotIndex) => ({
      ...slot,
      characterId: slotIndex < 2 ? 'duplicate-character' : null,
    })),
  }

  const result = store
    .getState()
    .saveCurrentFormationAsTemplate(invalidFormation)

  assert.deepEqual(result, {
    ok: false,
    reason: 'duplicate_character',
  })
  assert.deepEqual(store.getState().formationTemplates, [])
})

test('overwrites and renames a template without committing the current formation', () => {
  const store = createTestRoundStore()
  const originalDraft = renameFormation(
    store.getState().currentFormation,
    '原始範本',
  )
  const firstSaveResult = store
    .getState()
    .saveCurrentFormationAsTemplate(originalDraft)

  assert.equal(firstSaveResult.ok, true)

  const template = store.getState().formationTemplates[0]
  assert.ok(template)

  const overwriteDraft = renameFormation(
    store.getState().currentFormation,
    '覆蓋內容',
  )
  const overwriteResult = store
    .getState()
    .saveCurrentFormationAsTemplate(
      overwriteDraft,
      template.id,
    )

  assert.equal(overwriteResult.ok, true)
  assert.equal(
    store.getState().formationTemplates[0]?.id,
    template.id,
  )
  assert.equal(
    store.getState().formationTemplates[0]?.name,
    overwriteDraft.name,
  )

  assert.deepEqual(
    store
      .getState()
      .renameFormationTemplate(template.id, '改名後範本'),
    {
      ok: true,
    },
  )
  assert.equal(
    store.getState().formationTemplates[0]?.name,
    '改名後範本',
  )
})

test('locks formation editing during battle and returns to preparation', () => {
  const store = createTestRoundStore()
  const currentFormation = store.getState().currentFormation

  store.getState().openFormationOverlay()
  store.getState().beginBattle()

  assert.equal(store.getState().battleStatus, 'fighting')
  assert.equal(store.getState().isFormationOverlayOpen, false)

  store.getState().openFormationOverlay()

  assert.equal(store.getState().isFormationOverlayOpen, false)

  store.getState().finishBattle('player_victory')

  assert.equal(store.getState().battleStatus, 'finished')
  assert.equal(store.getState().battleOutcome, 'player_victory')

  store.getState().returnToBattlePreparation()

  assert.equal(store.getState().battleStatus, 'preparing')
  assert.equal(store.getState().battleOutcome, null)
  assert.equal(store.getState().currentFormation, currentFormation)
})

test('immediately saves a preparation preview position without changing templates', () => {
  const store = createTestRoundStore()
  const characterId = 'preview-character'
  const assignment = assignFormationMember({
    characterId,
    config: FORMATION_CONFIG,
    formation: store.getState().currentFormation,
  })

  assert.equal(assignment.ok, true)

  if (!assignment.ok) {
    return
  }

  assert.equal(
    store.getState().commitCurrentFormation(assignment.formation).ok,
    true,
  )
  assert.equal(
    store
      .getState()
      .saveCurrentFormationAsTemplate(assignment.formation)
      .ok,
    true,
  )
  const templatesBeforeMove = store.getState().formationTemplates

  assert.deepEqual(
    store.getState().moveCurrentFormationMember(
      characterId,
      FORMATION_CONFIG.maximumPositionX,
    ),
    {
      ok: true,
      formation: store.getState().currentFormation,
    },
  )
  assert.equal(
    store.getState().currentFormation.slots.find(
      (slot) => slot.characterId === characterId,
    )?.positionX,
    FORMATION_CONFIG.maximumPositionX,
  )
  assert.equal(
    store.getState().formationTemplates,
    templatesBeforeMove,
  )
})

test('rejects a preparation preview position update during battle', () => {
  const store = createTestRoundStore()
  const currentFormation = store.getState().currentFormation

  store.getState().beginBattle()

  assert.deepEqual(
    store.getState().moveCurrentFormationMember(
      'preview-character',
      FORMATION_CONFIG.maximumPositionX,
    ),
    {
      ok: false,
      reason: 'formation_locked',
    },
  )
  assert.equal(store.getState().currentFormation, currentFormation)
})

test('round reset clears formation, templates, and completed battle data', () => {
  const store = createTestRoundStore()
  const roundSequence = store.getState().roundSequence
  const assignedFormation = {
    ...store.getState().currentFormation,
    slots: store.getState().currentFormation.slots.map(
      (slot, slotIndex) => ({
        ...slot,
        characterId: slotIndex === 0
          ? 'round-character'
          : null,
      }),
    ),
  }

  assert.deepEqual(
    store.getState().commitCurrentFormation(assignedFormation),
    {
      ok: true,
    },
  )
  assert.equal(
    store
      .getState()
      .saveCurrentFormationAsTemplate(assignedFormation)
      .ok,
    true,
  )
  store.getState().beginBattle()
  store.getState().finishBattle('player_victory')

  store.getState().resetRound()

  const resetState = store.getState()

  assert.equal(resetState.roundSequence, roundSequence + 1)
  assert.equal(resetState.battleStatus, 'preparing')
  assert.equal(resetState.battleOutcome, null)
  assert.equal(resetState.isFormationOverlayOpen, false)
  assert.deepEqual(resetState.formationTemplates, [])
  assert.equal(
    resetState.currentFormation.name,
    FORMATION_CONFIG.defaultCurrentFormationName,
  )
  assert.ok(
    resetState.currentFormation.slots.every(
      ({ characterId }) => characterId === null,
    ),
  )
})
