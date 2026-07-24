import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ACTIVE_SKILLS,
} from '../../src/configs/combat/activeSkills.ts'
import {
  BASIC_ATTACKS,
} from '../../src/configs/combat/basicAttacks.ts'
import {
  PASSIVE_ABILITIES,
} from '../../src/configs/combat/passiveAbilities.ts'
import {
  CHARACTER_GENERATION_CONFIG,
} from '../../src/configs/character/characterGenerationConfig.ts'
import {
  CHARACTER_NAMES,
} from '../../src/configs/character/characterNames.ts'
import {
  CHARACTER_STAT_RANGES,
} from '../../src/configs/character/characterStats.ts'
import {
  PROFESSIONS,
} from '../../src/configs/character/professions.ts'
import {
  RECRUITMENT_CONFIG,
} from '../../src/configs/recruitment/recruitmentConfig.ts'
import {
  ECONOMY_CONFIG,
} from '../../src/configs/economy/economyConfig.ts'

interface IdentifiableConfig {
  readonly id: string
}

function assertUniqueIdentifiers(
  configs: readonly IdentifiableConfig[],
  configName: string,
): void {
  const identifiers = configs.map(({ id }) => id)

  assert.equal(
    new Set(identifiers).size,
    identifiers.length,
    `${configName} IDs must be unique`,
  )
}

function assertPositiveFiniteNumbers(value: unknown, valuePath: string): void {
  if (typeof value === 'number') {
    assert.ok(Number.isFinite(value), `${valuePath} must be finite`)
    assert.ok(value > 0, `${valuePath} must be positive`)
    return
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      assertPositiveFiniteNumbers(item, `${valuePath}[${index}]`)
    })
    return
  }

  if (typeof value === 'object' && value !== null) {
    for (const [key, nestedValue] of Object.entries(value)) {
      assertPositiveFiniteNumbers(nestedValue, `${valuePath}.${key}`)
    }
  }
}

test('keeps every character generation pool connected to its source config', () => {
  assert.equal(CHARACTER_GENERATION_CONFIG.names, CHARACTER_NAMES)
  assert.equal(
    CHARACTER_GENERATION_CONFIG.statRanges,
    CHARACTER_STAT_RANGES,
  )
  assert.equal(CHARACTER_GENERATION_CONFIG.professions, PROFESSIONS)
  assert.equal(CHARACTER_GENERATION_CONFIG.basicAttacks, BASIC_ATTACKS)
  assert.equal(CHARACTER_GENERATION_CONFIG.activeSkills, ACTIVE_SKILLS)
  assert.equal(
    CHARACTER_GENERATION_CONFIG.passiveAbilities,
    PASSIVE_ABILITIES,
  )
})

test('provides non-empty character content pools with valid identifiers', () => {
  assert.ok(CHARACTER_NAMES.length > 0)
  assert.ok(PROFESSIONS.length > 0)
  assert.ok(BASIC_ATTACKS.length > 0)
  assert.ok(ACTIVE_SKILLS.length > 0)
  assert.ok(PASSIVE_ABILITIES.length > 0)

  for (const characterName of CHARACTER_NAMES) {
    assert.equal(characterName.trim(), characterName)
    assert.ok(characterName.length > 0)
  }

  assertUniqueIdentifiers(PROFESSIONS, 'Profession')
  assertUniqueIdentifiers(BASIC_ATTACKS, 'Basic attack')
  assertUniqueIdentifiers(ACTIVE_SKILLS, 'Active skill')
  assertUniqueIdentifiers(PASSIVE_ABILITIES, 'Passive ability')
})

test('provides reachable stat ranges with positive steps', () => {
  for (const [statName, range] of Object.entries(CHARACTER_STAT_RANGES)) {
    assert.ok(Number.isFinite(range.min), `${statName}.min must be finite`)
    assert.ok(Number.isFinite(range.max), `${statName}.max must be finite`)
    assert.ok(Number.isFinite(range.step), `${statName}.step must be finite`)
    assert.ok(range.min <= range.max, `${statName}.min must not exceed max`)
    assert.ok(range.step > 0, `${statName}.step must be positive`)

    const stepCount = (range.max - range.min) / range.step
    assert.ok(
      Math.abs(stepCount - Math.round(stepCount)) < Number.EPSILON * 10,
      `${statName}.max must be reachable from min using step`,
    )
  }
})

test('provides valid tunable values for professions and combat content', () => {
  for (const profession of PROFESSIONS) {
    assert.ok(profession.displayName.length > 0)
    assertPositiveFiniteNumbers(
      profession.baseDuesPerSecond,
      `${profession.id}.baseDuesPerSecond`,
    )
  }

  for (const basicAttack of BASIC_ATTACKS) {
    assert.ok(basicAttack.displayName.length > 0)
    assertPositiveFiniteNumbers(basicAttack, basicAttack.id)
  }

  for (const activeSkill of ACTIVE_SKILLS) {
    assert.ok(activeSkill.displayName.length > 0)
    assertPositiveFiniteNumbers(activeSkill, activeSkill.id)
  }

  for (const passiveAbility of PASSIVE_ABILITIES) {
    assert.ok(passiveAbility.displayName.length > 0)
    assertPositiveFiniteNumbers(passiveAbility, passiveAbility.id)
  }
})

test('provides a playable initial recruitment configuration', () => {
  assertPositiveFiniteNumbers(RECRUITMENT_CONFIG, 'recruitment')
  assertPositiveFiniteNumbers(ECONOMY_CONFIG, 'economy')
  assert.ok(Number.isInteger(RECRUITMENT_CONFIG.initialRosterCapacity))
  assert.ok(Number.isInteger(RECRUITMENT_CONFIG.candidatesPerBatch))
  assert.ok(
    Number.isInteger(ECONOMY_CONFIG.duesSettlementIntervalMilliseconds),
  )
  assert.ok(
    RECRUITMENT_CONFIG.initialMoney >= RECRUITMENT_CONFIG.firstBatchCost,
    'Initial money must cover at least the first recruitment batch',
  )
})
