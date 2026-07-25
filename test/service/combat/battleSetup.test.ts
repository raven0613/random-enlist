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
  MONSTERS,
} from '../../../src/configs/combat/monsters.ts'
import {
  PROTOTYPE_ENCOUNTER,
} from '../../../src/configs/combat/prototypeEncounter.ts'
import type {
  RosterCharacter,
} from '../../../src/service/character/characterTypes.ts'
import {
  createEnemyBattleTeam,
  createPlayerBattleTeam,
} from '../../../src/service/combat/battle/createBattleSetup.ts'
import {
  assignFormationMember,
  createEmptyFormation,
  moveFormationMember,
} from '../../../src/service/combat/formation/formationOperations.ts'

function createRosterCharacter(id: string): RosterCharacter {
  return {
    id,
    name: id,
    professionId: 'engineer',
    stats: {
      health: 100,
      attack: 10,
      defense: 5,
      attacksPerSecond: 1,
      movementSpeed: 100,
    },
    basicAttackId: 'slash',
    activeSkillId: 'arc_cannon',
    activeSkillProgress: {
      level: 1,
      experience: 0,
    },
    passiveAbilityId: 'precision_calibration',
    passiveAbilityProgress: {
      level: 1,
      experience: 0,
    },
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
  const deploymentWidth =
    BATTLE_CONFIG.playerDeploymentMaximumX
    - BATTLE_CONFIG.playerDeploymentMinimumX

  assert.equal(playerTeam.length, 1)
  assert.equal(playerTeam[0]?.sourceId, character.id)
  assert.equal(playerTeam[0]?.displayName, character.name)
  assert.equal(
    playerTeam[0]?.positionX,
    BATTLE_CONFIG.playerDeploymentMinimumX
      + deploymentWidth * positionX,
  )
  assert.deepEqual(
    playerTeam[0]?.passiveAbilityIds,
    [character.passiveAbilityId],
  )
})

test('keeps battle input unchanged when only permanent skill levels differ', () => {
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
      },
      passiveAbilityProgress: {
        level: FUSION_CONFIG.passiveAbilityProgression.maximumLevel,
        experience: 0,
      },
    }],
  })

  assert.deepEqual(maximumLevelTeam, initialLevelTeam)
})

test('creates every configured enemy including duplicates beyond five members', () => {
  const enemyTeam = createEnemyBattleTeam({
    battleConfig: BATTLE_CONFIG,
    encounter: PROTOTYPE_ENCOUNTER,
    monsters: MONSTERS,
  })
  const repeatedMonsterId = PROTOTYPE_ENCOUNTER.monsterIds.find(
    (monsterId, index, allMonsterIds) =>
      allMonsterIds.indexOf(monsterId) !== index,
  )

  assert.ok(PROTOTYPE_ENCOUNTER.monsterIds.length > 5)
  assert.ok(repeatedMonsterId)
  assert.equal(
    enemyTeam.length,
    PROTOTYPE_ENCOUNTER.monsterIds.length,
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
  }
})

test('reports an encounter monster id that has no matching config', () => {
  assert.throws(
    () => createEnemyBattleTeam({
      battleConfig: BATTLE_CONFIG,
      encounter: {
        id: 'invalid-encounter',
        displayName: '無效遭遇',
        monsterIds: ['missing-monster'],
      },
      monsters: MONSTERS,
    }),
    /invalid-encounter.*missing-monster/,
  )
})
