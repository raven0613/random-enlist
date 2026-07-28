import assert from 'node:assert/strict'
import test from 'node:test'
import {
  FORMATION_CONFIG,
} from '../../../../src/configs/combat/formationConfig.ts'
import {
  applyFormationTemplate,
  assignFormationMember,
  createEmptyFormation,
  moveFormationMember,
  removeFormationMember,
  renameFormation,
  saveFormationTemplate,
  toggleFormationMember,
} from '../../../../src/service/combat/formation/formationOperations.ts'
import type {
  FormationData,
} from '../../../../src/service/combat/formation/formationTypes.ts'

function createCurrentFormation() {
  return createEmptyFormation({
    config: FORMATION_CONFIG,
    formationId: 'current-formation',
    formationName: FORMATION_CONFIG.defaultCurrentFormationName,
  })
}

function assignMembers(memberCount: number) {
  let formation = createCurrentFormation()

  for (let memberIndex = 0; memberIndex < memberCount; memberIndex += 1) {
    const result = assignFormationMember({
      characterId: `character-${memberIndex + 1}`,
      config: FORMATION_CONFIG,
      formation,
    })

    assert.equal(result.ok, true)

    if (result.ok) {
      formation = result.formation
    }
  }

  return formation
}

test('creates an empty formation from config slot and position values', () => {
  const formation = createCurrentFormation()

  assert.equal(
    formation.slots.length,
    FORMATION_CONFIG.maxPlayerFormationSize,
  )
  assert.ok(formation.slots.every(({ characterId }) => characterId === null))
  assert.ok(
    formation.slots.every(
      ({ positionX }) =>
        positionX >= FORMATION_CONFIG.minimumPositionX
        && positionX <= FORMATION_CONFIG.maximumPositionX,
    ),
  )
})

test('assigns each character once without mutating the source formation', () => {
  const initialFormation = createCurrentFormation()
  const firstResult = assignFormationMember({
    characterId: 'character-1',
    config: FORMATION_CONFIG,
    formation: initialFormation,
  })

  assert.equal(firstResult.ok, true)
  assert.ok(
    initialFormation.slots.every(({ characterId }) => characterId === null),
  )

  if (!firstResult.ok) {
    return
  }

  const duplicateResult = assignFormationMember({
    characterId: 'character-1',
    config: FORMATION_CONFIG,
    formation: firstResult.formation,
  })

  assert.deepEqual(duplicateResult, {
    ok: false,
    reason: 'duplicate_character',
  })
})

test('rejects another member when config formation capacity is full', () => {
  const fullFormation = assignMembers(
    FORMATION_CONFIG.maxPlayerFormationSize,
  )

  const result = assignFormationMember({
    characterId: 'overflow-character',
    config: FORMATION_CONFIG,
    formation: fullFormation,
  })

  assert.deepEqual(result, {
    ok: false,
    reason: 'formation_full',
  })
})

test('moves and removes a member while preserving other slots', () => {
  const formation = assignMembers(2)
  const characterId = 'character-1'
  const targetPositionX = FORMATION_CONFIG.maximumPositionX
  const moveResult = moveFormationMember({
    characterId,
    config: FORMATION_CONFIG,
    formation,
    positionX: targetPositionX,
  })

  assert.equal(moveResult.ok, true)

  if (!moveResult.ok) {
    return
  }

  const movedSlot = moveResult.formation.slots.find(
    (slot) => slot.characterId === characterId,
  )
  const otherSlotBeforeMove = formation.slots.find(
    (slot) => slot.characterId === 'character-2',
  )
  const otherSlotAfterMove = moveResult.formation.slots.find(
    (slot) => slot.characterId === 'character-2',
  )

  assert.equal(movedSlot?.positionX, targetPositionX)
  assert.deepEqual(otherSlotAfterMove, otherSlotBeforeMove)

  const removedFormation = removeFormationMember(
    moveResult.formation,
    characterId,
  )

  assert.ok(
    removedFormation.slots.every(
      (slot) => slot.characterId !== characterId,
    ),
  )
  assert.equal(
    removedFormation.slots.find(
      (slot) => slot.slotId === movedSlot?.slotId,
    )?.positionX,
    targetPositionX,
  )
})

test('toggles a member into and back out of the current formation', () => {
  const initialFormation = createCurrentFormation()
  const addedResult = toggleFormationMember({
    characterId: 'character-1',
    config: FORMATION_CONFIG,
    formation: initialFormation,
  })

  assert.equal(addedResult.ok, true)

  if (!addedResult.ok) {
    return
  }

  assert.ok(
    addedResult.formation.slots.some(
      ({ characterId }) => characterId === 'character-1',
    ),
  )

  const removedResult = toggleFormationMember({
    characterId: 'character-1',
    config: FORMATION_CONFIG,
    formation: addedResult.formation,
  })

  assert.equal(removedResult.ok, true)

  if (!removedResult.ok) {
    return
  }

  assert.ok(
    removedResult.formation.slots.every(
      ({ characterId }) => characterId !== 'character-1',
    ),
  )
})

test('rejects member positions outside the config range', () => {
  const formation = assignMembers(1)

  const result = moveFormationMember({
    characterId: 'character-1',
    config: FORMATION_CONFIG,
    formation,
    positionX: FORMATION_CONFIG.maximumPositionX
      + FORMATION_CONFIG.positionStep,
  })

  assert.deepEqual(result, {
    ok: false,
    reason: 'position_out_of_range',
  })
})

test('renames a copied formation without changing the source', () => {
  const formation = createCurrentFormation()
  const renamedFormation = renameFormation(formation, '遠征先遣隊')

  assert.equal(renamedFormation.name, '遠征先遣隊')
  assert.equal(
    formation.name,
    FORMATION_CONFIG.defaultCurrentFormationName,
  )
})

test('adds templates until config capacity then requests an overwrite target', () => {
  const currentFormation = assignMembers(1)
  let templates: readonly FormationData[] = []

  for (
    let templateIndex = 0;
    templateIndex < FORMATION_CONFIG.maxFormationTemplateCount;
    templateIndex += 1
  ) {
    const result = saveFormationTemplate({
      config: FORMATION_CONFIG,
      currentFormation: renameFormation(
        currentFormation,
        `隊伍 ${templateIndex + 1}`,
      ),
      templates,
    })

    assert.equal(result.ok, true)

    if (result.ok) {
      templates = result.templates
    }
  }

  const result = saveFormationTemplate({
    config: FORMATION_CONFIG,
    currentFormation,
    templates,
  })

  assert.deepEqual(result, {
    ok: false,
    reason: 'overwrite_required',
  })
})

test('overwrites only the selected template and keeps its stable identifier', () => {
  const firstSaveResult = saveFormationTemplate({
    config: FORMATION_CONFIG,
    currentFormation: renameFormation(
      assignMembers(1),
      '原始範本',
    ),
    templates: [],
  })

  assert.equal(firstSaveResult.ok, true)

  if (!firstSaveResult.ok) {
    return
  }

  const selectedTemplate = firstSaveResult.templates[0]
  assert.ok(selectedTemplate)

  const overwriteResult = saveFormationTemplate({
    config: FORMATION_CONFIG,
    currentFormation: renameFormation(
      assignMembers(2),
      '覆蓋後範本',
    ),
    overwriteTemplateId: selectedTemplate.id,
    templates: firstSaveResult.templates,
  })

  assert.equal(overwriteResult.ok, true)

  if (!overwriteResult.ok) {
    return
  }

  assert.equal(overwriteResult.templates[0]?.id, selectedTemplate.id)
  assert.equal(overwriteResult.templates[0]?.name, '覆蓋後範本')
  assert.equal(
    overwriteResult.templates[0]?.slots.filter(
      ({ characterId }) => characterId !== null,
    ).length,
    2,
  )
})

test('applies available members and leaves unavailable template slots empty', () => {
  const template = renameFormation(
    assignMembers(2),
    '夜巡隊',
  )
  const sourceTemplateSnapshot = structuredClone(template)
  const result = applyFormationTemplate({
    availableCharacterIds: new Set(['character-2']),
    currentFormationId: 'current-formation',
    template,
  })

  assert.equal(result.formation.id, 'current-formation')
  assert.equal(result.formation.name, template.name)
  assert.deepEqual(result.unavailableCharacterIds, ['character-1'])
  assert.ok(
    result.formation.slots.some(
      (slot) =>
        slot.characterId === null
        && template.slots.find(
          ({ slotId }) => slotId === slot.slotId,
        )?.characterId === 'character-1',
    ),
  )
  assert.ok(
    result.formation.slots.some(
      ({ characterId }) => characterId === 'character-2',
    ),
  )
  assert.deepEqual(template, sourceTemplateSnapshot)
})
