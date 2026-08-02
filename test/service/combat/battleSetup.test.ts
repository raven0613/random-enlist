import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  FORMATION_CONFIG,
} from '../../../src/configs/combat/formationConfig.ts'
import {
  FUSION_CONFIG,
} from '../../../src/configs/fusion/fusionConfig.ts'
import {
  CHARACTER_RARITIES,
} from '../../../src/configs/character/characterRarities.ts'
import {
  PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
} from '../../../src/configs/character/characterStats.ts'
import {
  MONSTERS,
} from '../../../src/configs/combat/monsters.ts'
import type {
  RosterCharacter,
} from '../../../src/service/character/characterTypes.ts'
import {
  createEnemyBattleWaves,
  createPlayerBattleTeam,
} from '../../../src/service/combat/battle/createBattleSetup.ts'
import {
  assignFormationMember,
  createEmptyFormation,
  moveFormationMember,
} from '../../../src/service/combat/formation/formationOperations.ts'
import type {
  EncounterConfig,
} from '../../../src/configs/combat/encounterTypes.ts'
import {
  MULTI_MEMBER_TEST_ENCOUNTER,
} from './encounterTestFixtures.ts'

function createEnemyBattleTeam(input: {
  readonly battleConfig: typeof BATTLE_CONFIG
  readonly encounter: EncounterConfig
  readonly monsters: typeof MONSTERS
}) {
  return createEnemyBattleWaves(input).flatMap(
    ({ combatants }) => combatants,
  )
}
function createRosterCharacter(id: string): RosterCharacter {
  return {
    id,
    name: id,
    portraitId: 'ember',
    professionId: 'engineer',
    rarity: CHARACTER_RARITIES[0].id,
    stats: {
      health: 100,
      attack: 10,
      defense: 5,
      attacksPerSecond: 1,
      movementSpeed: PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
    },
    basicAttackId: 'slash',
    activeSkillId: 'arc_cannon',
    activeSkillProgress: {
      level: 1,
      experience: 0,
      branch: null,
    },
    passiveAbilityId: 'precision_calibration',
    passiveAbilityProgress: {
      level: 1,
      experience: 0,
    },
    lifetimeFusionExperienceReceived: 0,
    status: 'idle',
    recruitedAtRoundSeconds: 0,
    idleSinceRoundSeconds: 0,
  }
}

test('converts available current formation members into shared battle input', () => {
  const character = createRosterCharacter('character-1')
  const emptyFormation = createEmptyFormation({
    config: FORMATION_CONFIG,
    formationId: 'current-formation',
    formationName: '測試隊伍',
  })
  const assignedResult = assignFormationMember({
    characterId: character.id,
    config: FORMATION_CONFIG,
    formation: emptyFormation,
  })

  assert.equal(assignedResult.ok, true)

  if (!assignedResult.ok) {
    return
  }

  const positionX = FORMATION_CONFIG.maximumPositionX
  const movedResult = moveFormationMember({
    characterId: character.id,
    config: FORMATION_CONFIG,
    formation: assignedResult.formation,
    positionX,
  })

  assert.equal(movedResult.ok, true)

  if (!movedResult.ok) {
    return
  }

  const playerTeam = createPlayerBattleTeam({
    battleConfig: BATTLE_CONFIG,
    formation: movedResult.formation,
    roster: [character],
  })
  const halfUnitWidth =
    BATTLE_CONFIG.defaultPlayerUnitWidth / 2
  const minimumCenterX =
    BATTLE_CONFIG.defensePlayerDeploymentMinimumX
    + halfUnitWidth
  const maximumCenterX =
    BATTLE_CONFIG.defensePlayerDeploymentMaximumX
    - halfUnitWidth

  assert.equal(playerTeam.length, 1)
  assert.equal(playerTeam[0]?.sourceId, character.id)
  assert.equal(playerTeam[0]?.displayName, character.name)
  assert.equal(playerTeam[0]?.portraitId, character.portraitId)
  assert.equal(playerTeam[0]?.rarity, character.rarity)
  assert.equal(
    playerTeam[0]?.positionX,
    minimumCenterX
      + (maximumCenterX - minimumCenterX) * positionX,
  )
  assert.ok(
    (playerTeam[0]?.positionX ?? Number.POSITIVE_INFINITY)
      + halfUnitWidth
    <= BATTLE_CONFIG.defenseReinforcementMinimumX,
  )
  assert.deepEqual(
    playerTeam[0]?.passiveAbilities,
    [{
      id: character.passiveAbilityId,
      level: character.passiveAbilityProgress.level,
    }],
  )
  assert.equal(
    playerTeam[0]?.activeSkillLevel,
    character.activeSkillProgress.level,
  )
  assert.equal(
    playerTeam[0]?.activeSkillBranch,
    character.activeSkillProgress.branch,
  )
})

test('carries permanent active skill level and branch into battle input', () => {
  const character = createRosterCharacter('character-level-test')
  const emptyFormation = createEmptyFormation({
    config: FORMATION_CONFIG,
    formationId: 'current-formation',
    formationName: '技能等級測試',
  })
  const assignedResult = assignFormationMember({
    characterId: character.id,
    config: FORMATION_CONFIG,
    formation: emptyFormation,
  })

  assert.equal(assignedResult.ok, true)

  if (!assignedResult.ok) {
    return
  }

  const initialLevelTeam = createPlayerBattleTeam({
    battleConfig: BATTLE_CONFIG,
    formation: assignedResult.formation,
    roster: [character],
  })
  const maximumLevelTeam = createPlayerBattleTeam({
    battleConfig: BATTLE_CONFIG,
    formation: assignedResult.formation,
    roster: [{
      ...character,
      activeSkillProgress: {
        level: FUSION_CONFIG.activeSkillProgression.maximumLevel,
        experience: 0,
        branch: 'C',
      },
      passiveAbilityProgress: {
        level: FUSION_CONFIG.passiveAbilityProgression.maximumLevel,
        experience: 0,
      },
    }],
  })

  assert.equal(initialLevelTeam[0]?.activeSkillLevel, 1)
  assert.equal(initialLevelTeam[0]?.activeSkillBranch, null)
  assert.equal(
    maximumLevelTeam[0]?.activeSkillLevel,
    FUSION_CONFIG.activeSkillProgression.maximumLevel,
  )
  assert.equal(maximumLevelTeam[0]?.activeSkillBranch, 'C')
  assert.deepEqual(
    initialLevelTeam[0]?.passiveAbilities,
    [{
      id: character.passiveAbilityId,
      level: character.passiveAbilityProgress.level,
    }],
  )
  assert.deepEqual(
    maximumLevelTeam[0]?.passiveAbilities,
    [{
      id: character.passiveAbilityId,
      level:
        FUSION_CONFIG.passiveAbilityProgression.maximumLevel,
    }],
  )
  assert.deepEqual(
    {
      ...maximumLevelTeam[0],
      activeSkillLevel: initialLevelTeam[0]?.activeSkillLevel,
      activeSkillBranch: initialLevelTeam[0]?.activeSkillBranch,
      passiveAbilities:
        initialLevelTeam[0]?.passiveAbilities,
    },
    initialLevelTeam[0],
  )
})

test('blocks a legacy level-five character until an active skill branch is selected', () => {
  const character = {
    ...createRosterCharacter('legacy-branchless-character'),
    activeSkillProgress: {
      level: 5,
      experience: 0,
      branch: null,
    },
  } satisfies RosterCharacter
  const emptyFormation = createEmptyFormation({
    config: FORMATION_CONFIG,
    formationId: 'current-formation',
    formationName: '待補選分支隊伍',
  })
  const assignedResult = assignFormationMember({
    characterId: character.id,
    config: FORMATION_CONFIG,
    formation: emptyFormation,
  })

  assert.equal(assignedResult.ok, true)

  if (!assignedResult.ok) {
    return
  }

  assert.throws(
    () => createPlayerBattleTeam({
      battleConfig: BATTLE_CONFIG,
      formation: assignedResult.formation,
      roster: [character],
    }),
    /legacy-branchless-character.*active skill branch/i,
  )
})

test('creates every configured enemy including duplicates beyond five members', () => {
  const enemyTeam = createEnemyBattleTeam({
    battleConfig: BATTLE_CONFIG,
    encounter: MULTI_MEMBER_TEST_ENCOUNTER,
    monsters: MONSTERS,
  })
  const encounterEnemies = MULTI_MEMBER_TEST_ENCOUNTER.waves.flatMap(
    ({ enemies }) => enemies,
  )
  const repeatedMonsterId = encounterEnemies.find(
    ({ monsterId }, index, allEnemies) =>
      allEnemies.findIndex(
        (enemy) => enemy.monsterId === monsterId,
      ) !== index,
  )

  assert.ok(encounterEnemies.length > 5)
  assert.ok(repeatedMonsterId)
  assert.ok(enemyTeam.every(({ portraitId }) => portraitId === null))
  assert.ok(enemyTeam.every(({ rarity }) => rarity === null))
  assert.equal(
    enemyTeam.length,
    encounterEnemies.length,
  )
  assert.equal(
    new Set(enemyTeam.map(({ instanceId }) => instanceId)).size,
    enemyTeam.length,
  )

  for (const combatant of enemyTeam) {
    const monster = MONSTERS.find(
      ({ id }) => id === combatant.sourceId,
    )

    assert.equal(combatant.displayName, monster?.displayName)
    assert.equal(
      combatant.activeSkillLevel,
      monster?.activeSkillLevel,
    )
    assert.equal(
      combatant.activeSkillBranch,
      monster?.activeSkillBranch,
    )
    assert.deepEqual(
      combatant.passiveAbilities,
      monster?.passiveAbilities,
    )
    assert.ok(
      combatant.positionX
        >= BATTLE_CONFIG.defenseReinforcementMinimumX,
    )
    assert.ok(
      combatant.positionX + combatant.unitWidth / 2
        <= BATTLE_CONFIG.battlefieldMaximumX,
    )
  }
})

test('preserves variable encounter wave ids, arrivals, and membership', () => {
  const encounterEnemies = MULTI_MEMBER_TEST_ENCOUNTER.waves.flatMap(
    ({ enemies }) => enemies,
  )
  const firstEnemy = encounterEnemies[0]
  const secondEnemy = encounterEnemies[1]

  assert.ok(firstEnemy)
  assert.ok(secondEnemy)

  const waves = createEnemyBattleWaves({
    battleConfig: BATTLE_CONFIG,
    encounter: {
      ...MULTI_MEMBER_TEST_ENCOUNTER,
      waves: [
        {
          id: 'opening',
          arrivalTimeSeconds: 0,
          enemies: [firstEnemy],
        },
        {
          id: 'reinforcement',
          arrivalTimeSeconds: 7,
          enemies: [secondEnemy],
        },
      ],
    },
    monsters: MONSTERS,
  })

  assert.deepEqual(
    waves.map(({ id, arrivalTimeSeconds, combatants }) => ({
      id,
      arrivalTimeSeconds,
      combatantIds: combatants.map(({ instanceId }) => instanceId),
    })),
    [
      {
        id: 'opening',
        arrivalTimeSeconds: 0,
        combatantIds: [firstEnemy.instanceId],
      },
      {
        id: 'reinforcement',
        arrivalTimeSeconds: 7,
        combatantIds: [secondEnemy.instanceId],
      },
    ],
  )
})

test('applies independent per-stat enemy scaling', () => {
  const monster = MONSTERS[0]
  assert.ok(monster)
  const createEncounter = (
    statMultipliers: {
      readonly health: number
      readonly attack: number
      readonly defense: number
    },
  ) => ({
    id: 'enemy-stat-scaling',
    displayName: '敵方數值倍率測試',
    challengeTags: monster.challengeRoles,
    waves: [{
      id: 'main',
      arrivalTimeSeconds: 0,
      enemies: [{
        instanceId: 'enemy-stat-scaling:1',
        monsterId: monster.id,
        positionRatio: 0.5,
        statMultipliers,
        activeSkillLevel: monster.activeSkillLevel,
        activeSkillBranch: monster.activeSkillBranch,
        passiveAbilities: monster.passiveAbilities,
      }],
    }],
  })
  const perStatMultipliers = {
    health: 1.25,
    attack: 0.75,
    defense: 1.1,
  }
  const perStatTeam = createEnemyBattleTeam({
    battleConfig: BATTLE_CONFIG,
    encounter: createEncounter(perStatMultipliers),
    monsters: MONSTERS,
  })

  assert.deepEqual(perStatTeam[0]?.stats, {
    health:
      monster.stats.health * perStatMultipliers.health,
    attack:
      monster.stats.attack * perStatMultipliers.attack,
    defense:
      monster.stats.defense * perStatMultipliers.defense,
    attacksPerSecond: monster.stats.attacksPerSecond,
    movementSpeed: monster.stats.movementSpeed,
  })
})
test('carries configured monster passive ids and levels into battle input', () => {
  const monster = MONSTERS.find(
    ({ passiveAbilities }) =>
      passiveAbilities.length > 0,
  )
  assert.ok(monster)

  const enemyTeam = createEnemyBattleTeam({
    battleConfig: BATTLE_CONFIG,
    encounter: {
      id: 'monster-passive-level-test',
      displayName: '怪物被動等級測試',
      challengeTags: monster.challengeRoles,
      waves: [{
        id: 'main',
        arrivalTimeSeconds: 0,
        enemies: [{
          instanceId: 'monster-passive-level-test:1',
          monsterId: monster.id,
          positionRatio: 0.5,
          statMultipliers: {
            health: 1,
            attack: 1,
            defense: 1,
          },
          activeSkillLevel: monster.activeSkillLevel,
          activeSkillBranch: monster.activeSkillBranch,
          passiveAbilities: monster.passiveAbilities,
        }],
      }],
    },
    monsters: MONSTERS,
  })

  assert.deepEqual(
    enemyTeam[0]?.passiveAbilities,
    monster.passiveAbilities,
  )
})

test('reports an encounter monster id that has no matching config', () => {
  assert.throws(
    () => createEnemyBattleTeam({
      battleConfig: BATTLE_CONFIG,
      encounter: {
        id: 'invalid-encounter',
        displayName: '無效遭遇',
        challengeTags: [],
        waves: [{
          id: 'main',
          arrivalTimeSeconds: 0,
          enemies: [{
            instanceId: 'invalid-encounter:1',
            monsterId: 'missing-monster',
            positionRatio: 0.5,
            statMultipliers: {
              health: 1,
              attack: 1,
              defense: 1,
            },
            activeSkillLevel: 1,
            activeSkillBranch: null,
            passiveAbilities: [],
          }],
        }],
      },
      monsters: MONSTERS,
    }),
    /invalid-encounter.*missing-monster/,
  )
})
