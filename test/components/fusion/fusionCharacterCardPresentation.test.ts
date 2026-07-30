import assert from 'node:assert/strict'
import test from 'node:test'
import {
  PROFESSIONS,
} from '../../../src/configs/character/professions.ts'
import {
  getFusionCharacterCardPresentation,
} from '../../../src/components/fusion/fusionCharacterCardPresentation.ts'
import {
  createCandidateCharacter,
  createRosterCharacter,
} from '../../fixtures/createRosterCharacter.ts'

test('shows configured dues for roster and candidate fusion cards', () => {
  const profession = PROFESSIONS[1]
  assert.ok(profession)
  const characters = [
    createRosterCharacter('roster-material', {
      professionId: profession.id,
    }),
    createCandidateCharacter('candidate-material', {
      professionId: profession.id,
    }),
  ]

  for (const character of characters) {
    const presentation =
      getFusionCharacterCardPresentation(character)

    assert.equal(
      presentation.duesPerSecond,
      profession.baseDuesPerSecond,
    )
  }
})
