import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ACTIVE_SKILLS,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  BASIC_ATTACKS,
} from '../../../src/configs/combat/basicAttacks.ts'
import {
  PASSIVE_ABILITIES,
} from '../../../src/configs/combat/passiveAbilities.ts'
import {
  formatActiveSkill,
  formatBasicAttack,
  formatPassiveAbility,
} from '../../../src/components/character/characterDisplayText.ts'
import {
  getCharacterAbilityDetails,
} from '../../../src/components/character/getCharacterAbilityDetails.ts'

test('returns the three configured character abilities with shared display text', () => {
  const basicAttack = BASIC_ATTACKS[0]
  const activeSkill = ACTIVE_SKILLS[0]
  const passiveAbility = PASSIVE_ABILITIES[0]
  assert.ok(basicAttack)
  assert.ok(activeSkill)
  assert.ok(passiveAbility)

  const details = getCharacterAbilityDetails({
    basicAttackId: basicAttack.id,
    activeSkillId: activeSkill.id,
    passiveAbilityId: passiveAbility.id,
  })

  assert.deepEqual(
    details.map(({ kind }) => kind),
    [
      'basic_attack',
      'active_skill',
      'passive_ability',
    ],
  )
  assert.deepEqual(
    details.map(({ description }) => description),
    [
      formatBasicAttack(basicAttack),
      formatActiveSkill(activeSkill),
      formatPassiveAbility(passiveAbility),
    ],
  )
  assert.deepEqual(
    details.map(({ displayName }) => displayName),
    [
      basicAttack.displayName,
      activeSkill.displayName,
      passiveAbility.displayName,
    ],
  )
  assert.match(
    details[0]?.description ?? '',
    new RegExp(
      `射程 ${Math.round(basicAttack.rangeRatio * 100)}% 戰場寬度`,
    ),
  )
})

test('throws a contextual error for an unknown ability identifier', () => {
  const activeSkill = ACTIVE_SKILLS[0]
  const passiveAbility = PASSIVE_ABILITIES[0]
  assert.ok(activeSkill)
  assert.ok(passiveAbility)

  assert.throws(
    () => getCharacterAbilityDetails({
      basicAttackId: 'missing-basic-attack' as never,
      activeSkillId: activeSkill.id,
      passiveAbilityId: passiveAbility.id,
    }),
    /basic attack config "missing-basic-attack" was not found/,
  )
})
