import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ACTIVE_SKILLS,
} from '../../src/configs/combat/activeSkills.ts'
import {
  BASIC_ATTACKS,
} from '../../src/configs/combat/basicAttacks.ts'
import {
  BATTLE_CONFIG,
} from '../../src/configs/combat/battleConfig.ts'
import {
  CHAMPION_CONFIG,
} from '../../src/configs/champion/championConfig.ts'
import {
  COMBAT_FEEDBACK_CONFIG,
} from '../../src/configs/combat/combatFeedback.ts'
import {
  PASSIVE_ABILITIES,
  PASSIVE_ABILITY_DEFINITIONS,
} from '../../src/configs/combat/passiveAbilities.ts'
import {
  TARGET_PRIORITIES,
} from '../../src/configs/combat/targeting.ts'
import {
  FORMATION_CONFIG,
} from '../../src/configs/combat/formationConfig.ts'
import {
  MONSTERS,
} from '../../src/configs/combat/monsters.ts'
import {
  PROTOTYPE_ENCOUNTER,
} from '../../src/configs/combat/prototypeEncounter.ts'
import {
  CHARACTER_GENERATION_CONFIG,
} from '../../src/configs/character/characterGenerationConfig.ts'
import {
  CHARACTER_NAMES,
} from '../../src/configs/character/characterNames.ts'
import {
  CHARACTER_ALLOCATABLE_STATS,
  PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
} from '../../src/configs/character/characterStats.ts'
import {
  CHARACTER_RARITIES,
  CHARACTER_RARITY_SYSTEM_CONFIG,
} from '../../src/configs/character/characterRarities.ts'
import {
  PROFESSIONS,
} from '../../src/configs/character/professions.ts'
import {
  CHARACTER_PORTRAITS,
} from '../../src/configs/character/characterPortraits.ts'
import {
  RECRUITMENT_CONFIG,
} from '../../src/configs/recruitment/recruitmentConfig.ts'
import {
  ECONOMY_CONFIG,
} from '../../src/configs/economy/economyConfig.ts'
import {
  FUSION_CONFIG,
} from '../../src/configs/fusion/fusionConfig.ts'
import {
  validatePassiveAbilityDefinitions,
} from '../../src/service/combat/passives/validatePassiveAbilityDefinitions.ts'
import {
  validateCharacterRarityAndStatsConfig,
} from '../../src/service/character/stats/validateCharacterRarityAndStatsConfig.ts'
import {
  validateCombatFeedbackConfig,
} from '../../src/configs/combat/validateCombatFeedbackConfig.ts'
import {
  validateChampionConfig,
} from '../../src/service/champion/validateChampionConfig.ts'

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
    CHARACTER_GENERATION_CONFIG.portraits,
    CHARACTER_PORTRAITS,
  )
  assert.equal(
    CHARACTER_GENERATION_CONFIG.rarities,
    CHARACTER_RARITIES,
  )
  assert.equal(
    CHARACTER_GENERATION_CONFIG.raritySystem,
    CHARACTER_RARITY_SYSTEM_CONFIG,
  )
  assert.equal(
    CHARACTER_GENERATION_CONFIG.statConfigs,
    CHARACTER_ALLOCATABLE_STATS,
  )
  assert.equal(
    CHARACTER_GENERATION_CONFIG.fixedMovementSpeed,
    PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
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
  assert.ok(CHARACTER_PORTRAITS.length > 0)
  assert.ok(PROFESSIONS.length > 0)
  assert.ok(BASIC_ATTACKS.length > 0)
  assert.ok(ACTIVE_SKILLS.length > 0)
  assert.ok(PASSIVE_ABILITIES.length > 0)

  for (const characterName of CHARACTER_NAMES) {
    assert.equal(characterName.trim(), characterName)
    assert.ok(characterName.length > 0)
  }

  assertUniqueIdentifiers(PROFESSIONS, 'Profession')
  assertUniqueIdentifiers(CHARACTER_PORTRAITS, 'Character portrait')
  assertUniqueIdentifiers(BASIC_ATTACKS, 'Basic attack')
  assertUniqueIdentifiers(ACTIVE_SKILLS, 'Active skill')
  assertUniqueIdentifiers(PASSIVE_ABILITIES, 'Passive ability')
  assertUniqueIdentifiers(CHARACTER_RARITIES, 'Character rarity')
})

test('makes the two distinct melee active skills available to character generation', () => {
  const exposeThrust = ACTIVE_SKILLS.find(
    ({ id }) => id === 'expose_thrust',
  )
  const whirlwindSlash = ACTIVE_SKILLS.find(
    ({ id }) => id === 'whirlwind_slash',
  )

  assert.ok(exposeThrust)
  assert.ok(whirlwindSlash)
  assert.ok(CHARACTER_GENERATION_CONFIG.activeSkills.includes(exposeThrust))
  assert.ok(
    CHARACTER_GENERATION_CONFIG.activeSkills.includes(whirlwindSlash),
  )
  assert.ok(
    exposeThrust.base.effects.some(
      ({ type }) => type === 'damage',
    ),
  )
  assert.ok(
    whirlwindSlash.base.effects.some(
      (effect) =>
        effect.type === 'damage'
        && effect.target.type === 'nearby_enemies',
    ),
  )
  assert.ok(
    exposeThrust.base.targeting.castRangeRatio
    < whirlwindSlash.base.targeting.castRangeRatio,
  )
})

test('provides valid rarity budgets and reachable stat allocations', () => {
  assert.doesNotThrow(() => {
    validateCharacterRarityAndStatsConfig({
      fixedMovementSpeed: PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
      rarities: CHARACTER_RARITIES,
      raritySystem: CHARACTER_RARITY_SYSTEM_CONFIG,
      statConfigs: CHARACTER_ALLOCATABLE_STATS,
    })
  })

  for (const [statName, statConfig] of Object.entries(
    CHARACTER_ALLOCATABLE_STATS,
  )) {
    const stepCount =
      (statConfig.max - statConfig.base) / statConfig.step

    assert.ok(
      Math.abs(stepCount - Math.round(stepCount)) < Number.EPSILON * 10,
      `${statName}.max must be reachable from base using step`,
    )
  }
})

test('provides valid combat damage text feedback configuration', () => {
  assert.doesNotThrow(() => {
    validateCombatFeedbackConfig(
      COMBAT_FEEDBACK_CONFIG,
      ACTIVE_SKILLS,
    )
  })
})

test('provides a valid config-driven default champion team', () => {
  assert.doesNotThrow(() => {
    validateChampionConfig({
      activeSkillIds: new Set(
        ACTIVE_SKILLS.map(({ id }) => id),
      ),
      championConfig: CHAMPION_CONFIG,
      formationConfig: FORMATION_CONFIG,
      fusionConfig: FUSION_CONFIG,
      passiveAbilityIds: new Set(
        PASSIVE_ABILITIES.map(({ id }) => id),
      ),
      raritySystem: CHARACTER_RARITY_SYSTEM_CONFIG,
      statConfigs: CHARACTER_ALLOCATABLE_STATS,
    })
  })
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
    assert.ok(basicAttack.iconId.length > 0)
    assert.ok(basicAttack.rangeRatio > 0)
    assert.ok(basicAttack.rangeRatio < 1)
    assert.equal(basicAttack.targetPriority, 'nearest_enemy')
    assert.equal(basicAttack.targetLockStrategy, 'per_action')
    assertPositiveFiniteNumbers(basicAttack, basicAttack.id)
  }

  const activeSkillTargetPriorities = new Set(
    Object.values(TARGET_PRIORITIES),
  )
  const controlAccumulationModes = new Set([
    'continue',
    'reset_and_pause',
  ])

  for (const activeSkill of ACTIVE_SKILLS) {
    assert.ok(activeSkill.displayName.length > 0)
    assert.ok(activeSkill.iconId.length > 0)
    assert.ok(activeSkill.base.targeting.castRangeRatio > 0)
    assert.ok(activeSkill.base.targeting.castRangeRatio <= 1)
    assert.ok(
      activeSkillTargetPriorities.has(
        activeSkill.base.targeting.priority,
      ),
    )
    assert.equal(
      activeSkill.base.targeting.lockStrategy,
      'per_action',
    )
    assert.ok(
      controlAccumulationModes.has(
        activeSkill.base.controlAccumulation.stun,
      ),
    )
    assert.ok(
      controlAccumulationModes.has(
        activeSkill.base.controlAccumulation.sleep,
      ),
    )
    assertPositiveFiniteNumbers(activeSkill.base, activeSkill.id)
  }

  for (const passiveAbility of PASSIVE_ABILITY_DEFINITIONS) {
    assert.ok(passiveAbility.displayName.length > 0)
    assert.ok(passiveAbility.iconId.length > 0)
  }

  assert.doesNotThrow(() =>
    validatePassiveAbilityDefinitions(
      PASSIVE_ABILITY_DEFINITIONS,
    )
  )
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

test('provides valid skill progression and fusion probability config', () => {
  const {
    activeSkillProgression,
    passiveAbilityProgression,
  } = FUSION_CONFIG

  assert.equal(
    activeSkillProgression.experienceRequiredByLevel.length,
    activeSkillProgression.maximumLevel - 1,
  )
  assert.equal(
    passiveAbilityProgression.experienceRequiredByLevel.length,
    passiveAbilityProgression.maximumLevel - 1,
  )

  for (const progression of [
    activeSkillProgression,
    passiveAbilityProgression,
  ]) {
    assertPositiveFiniteNumbers(
      progression.experienceRequiredByLevel,
      'fusion.experienceRequiredByLevel',
    )

    for (
      let requirementIndex = 1;
      requirementIndex
        < progression.experienceRequiredByLevel.length;
      requirementIndex += 1
    ) {
      const previousRequirement =
        progression.experienceRequiredByLevel[requirementIndex - 1]
      const currentRequirement =
        progression.experienceRequiredByLevel[requirementIndex]

      assert.ok(previousRequirement !== undefined)
      assert.ok(currentRequirement !== undefined)
      assert.ok(currentRequirement >= previousRequirement)
    }
  }

  const activeTotalExperience =
    activeSkillProgression.experienceRequiredByLevel.reduce(
      (total, requirement) => total + requirement,
      0,
    )
  const passiveTotalExperience =
    passiveAbilityProgression.experienceRequiredByLevel.reduce(
      (total, requirement) => total + requirement,
      0,
    )
  const passiveEarlyRequirements =
    passiveAbilityProgression.experienceRequiredByLevel.slice(0, 2)
  const passiveLateRequirements =
    passiveAbilityProgression.experienceRequiredByLevel.slice(-2)

  assert.ok(activeTotalExperience > passiveTotalExperience)
  assert.ok(
    passiveLateRequirements.every((lateRequirement) =>
      passiveEarlyRequirements.every(
        (earlyRequirement) => lateRequirement > earlyRequirement,
      )),
  )
  assert.ok(FUSION_CONFIG.rosterMaterialBaseSkillExperience > 0)
  assert.ok(FUSION_CONFIG.candidateMaterialBaseSkillExperience > 0)
  assert.ok(
    Number.isFinite(
      FUSION_CONFIG.rosterMaterialLifetimeFusionExperienceRecoveryRatio,
    ),
  )
  assert.ok(
    FUSION_CONFIG.rosterMaterialLifetimeFusionExperienceRecoveryRatio
      >= 0,
  )
  assert.ok(
    FUSION_CONFIG.rosterMaterialLifetimeFusionExperienceRecoveryRatio
      <= 1,
  )
  assert.ok(FUSION_CONFIG.baseNewSkillDiscoveryChance >= 0)
  assert.ok(FUSION_CONFIG.baseNewSkillDiscoveryChance <= 1)
  assert.ok(
    FUSION_CONFIG.additionalNewSkillDiscoveryChancePerExtraMaterial >= 0,
  )
  assert.ok(
    FUSION_CONFIG.additionalNewSkillDiscoveryChancePerExtraMaterial <= 1,
  )
  assert.ok(FUSION_CONFIG.maximumNewSkillDiscoveryChance >= 0)
  assert.ok(FUSION_CONFIG.maximumNewSkillDiscoveryChance <= 1)
  assert.ok(
    FUSION_CONFIG.baseNewSkillDiscoveryChance
    <= FUSION_CONFIG.maximumNewSkillDiscoveryChance,
  )
})

test('provides valid formation capacity and normalized positions', () => {
  assert.ok(Number.isInteger(FORMATION_CONFIG.maxPlayerFormationSize))
  assert.ok(Number.isInteger(FORMATION_CONFIG.maxFormationTemplateCount))
  assert.ok(FORMATION_CONFIG.maxPlayerFormationSize > 0)
  assert.ok(FORMATION_CONFIG.maxFormationTemplateCount > 0)
  assert.ok(FORMATION_CONFIG.minimumPositionX >= 0)
  assert.ok(FORMATION_CONFIG.maximumPositionX <= 1)
  assert.ok(
    FORMATION_CONFIG.minimumPositionX
    < FORMATION_CONFIG.maximumPositionX,
  )
  assert.ok(FORMATION_CONFIG.positionStep > 0)
  assert.ok(FORMATION_CONFIG.defaultCurrentFormationName.length > 0)
})

test('provides valid battle dimensions and timing values', () => {
  assert.ok(BATTLE_CONFIG.fixedStepSeconds > 0)
  assert.ok(
    BATTLE_CONFIG.maximumAdvanceSecondsPerTick
    >= BATTLE_CONFIG.fixedStepSeconds,
  )
  assert.ok(
    BATTLE_CONFIG.battlefieldMinimumX
    < BATTLE_CONFIG.playerDeploymentMinimumX,
  )
  assert.ok(
    BATTLE_CONFIG.playerDeploymentMinimumX
    < BATTLE_CONFIG.playerDeploymentMaximumX,
  )
  assert.ok(
    BATTLE_CONFIG.playerDeploymentMaximumX
    < BATTLE_CONFIG.enemyDeploymentMinimumX,
  )
  assert.ok(
    BATTLE_CONFIG.enemyDeploymentMinimumX
    < BATTLE_CONFIG.enemyDeploymentMaximumX,
  )
  assert.ok(
    BATTLE_CONFIG.enemyDeploymentMaximumX
    < BATTLE_CONFIG.battlefieldMaximumX,
  )
  assert.ok(BATTLE_CONFIG.allowedSameTeamOverlapRatio >= 0)
  assert.ok(BATTLE_CONFIG.allowedSameTeamOverlapRatio < 1)
  assert.ok(BATTLE_CONFIG.defaultPlayerUnitWidth > 0)
  assert.ok(BATTLE_CONFIG.movementSpeedToWorldUnits > 0)
  assert.ok(BATTLE_CONFIG.defenseScale > 0)
  assert.ok(BATTLE_CONFIG.minimumDamage > 0)
  assert.ok(BATTLE_CONFIG.minimumActionIntervalSeconds > 0)
  assert.ok(
    BATTLE_CONFIG.controlRecoveryActionIntervalSeconds > 0,
  )
  assert.ok(BATTLE_CONFIG.settlementMaximumSeconds > 0)
})

test('connects monster and encounter ids to existing combat config', () => {
  assert.ok(MONSTERS.length > 0)
  assert.ok(PROTOTYPE_ENCOUNTER.enemies.length > 5)
  assertUniqueIdentifiers(MONSTERS, 'Monster')

  const basicAttackIds = new Set(BASIC_ATTACKS.map(({ id }) => id))
  const activeSkillIds = new Set(ACTIVE_SKILLS.map(({ id }) => id))
  const passiveAbilityIds = new Set(
    PASSIVE_ABILITY_DEFINITIONS.map(({ id }) => id),
  )
  const monsterIds = new Set<string>(
    MONSTERS.map(({ id }) => id),
  )

  for (const monster of MONSTERS) {
    assert.ok(monster.displayName.length > 0)
    assertPositiveFiniteNumbers(monster.stats, monster.id)
    assert.ok(monster.unitWidth > 0)
    assert.ok(basicAttackIds.has(monster.basicAttackId))
    assert.ok(activeSkillIds.has(monster.activeSkillId))
    assert.ok(
      monster.passiveAbilities.every(
        ({ id, level }) =>
          passiveAbilityIds.has(id)
          && Number.isInteger(level)
          && level >= 1
          && level <= FUSION_CONFIG
            .passiveAbilityProgression.maximumLevel,
      ),
    )
  }

  assert.ok(
    PROTOTYPE_ENCOUNTER.enemies.every(
      ({ monsterId }) => monsterIds.has(monsterId),
    ),
  )
})
