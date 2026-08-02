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
  MONSTERS,
} from '../../src/configs/combat/monsters.ts'
import {
  PASSIVE_ABILITY_DEFINITIONS,
} from '../../src/configs/combat/passiveAbilities.ts'
import {
  FUSION_CONFIG,
} from '../../src/configs/fusion/fusionConfig.ts'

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
  assert.ok(
    BATTLE_CONFIG.defensePlayerDeploymentMinimumX
      >= BATTLE_CONFIG.battlefieldMinimumX,
  )
  assert.equal(
    BATTLE_CONFIG.defensePlayerDeploymentMaximumX,
    BATTLE_CONFIG.defenseReinforcementMinimumX,
  )
  assert.ok(
    BATTLE_CONFIG.defenseReinforcementMaximumX
      <= BATTLE_CONFIG.battlefieldMaximumX,
  )
  assert.ok(
    BATTLE_CONFIG.defenseWaveEarlyArrivalDelaySeconds > 0,
  )
  assert.equal(
    BATTLE_CONFIG.defenseOutpostPositionX
      + BATTLE_CONFIG.defenseOutpostUnitWidth / 2,
    BATTLE_CONFIG.defensePlayerDeploymentMinimumX,
  )
  assert.ok(
    Number.isInteger(BATTLE_CONFIG.defenseOutpostBaseDurability),
  )
  assert.ok(BATTLE_CONFIG.defenseOutpostBaseDurability > 0)
  assert.ok(BATTLE_CONFIG.defenseOutpostDamagePerAttack > 0)
  assert.ok(
    Number.isInteger(
      BATTLE_CONFIG.defenseBaseNaturalInterceptCapacity,
    ),
  )
  assert.ok(BATTLE_CONFIG.defenseBaseNaturalInterceptCapacity > 0)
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

test('connects every monster id to existing combat config', () => {
  const monsterIds = new Set(MONSTERS.map(({ id }) => id))
  const basicAttackIds = new Set(BASIC_ATTACKS.map(({ id }) => id))
  const activeSkillIds = new Set(ACTIVE_SKILLS.map(({ id }) => id))
  const passiveAbilityIds = new Set(
    PASSIVE_ABILITY_DEFINITIONS.map(({ id }) => id),
  )
  const defenseRoles = new Set([
    'advancer',
    'ranged',
    'support',
  ])

  assert.ok(MONSTERS.length > 0)
  assert.equal(monsterIds.size, MONSTERS.length)

  for (const monster of MONSTERS) {
    assert.ok(monster.displayName.length > 0)
    assert.ok(
      Object.values(monster.stats).every(
        (value) => Number.isFinite(value) && value > 0,
      ),
    )
    assert.ok(monster.unitWidth > 0)
    assert.ok(basicAttackIds.has(monster.basicAttackId))
    assert.ok(activeSkillIds.has(monster.activeSkillId))
    assert.ok(defenseRoles.has(monster.defenseProfile.role))
    assert.ok(
      Number.isInteger(
        monster.defenseProfile.breakthroughCount,
      ),
    )
    assert.ok(monster.defenseProfile.breakthroughCount >= 0)
    assert.ok(
      monster.defenseProfile.outpostAttack
        .initialWindupSeconds > 0,
    )
    assert.ok(
      monster.defenseProfile.outpostAttack
        .repeatIntervalSeconds > 0,
    )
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
})
