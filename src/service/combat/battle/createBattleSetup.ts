import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import type {
  EncounterConfig,
} from '../../../configs/combat/prototypeEncounter.ts'
import type {
  MonsterConfig,
} from '../../../configs/combat/monsters.ts'
import type {
  RosterCharacter,
} from '../../character/characterTypes.ts'
import {
  requiresActiveSkillBranch,
} from '../../character/activeSkillBranch.ts'
import type {
  FormationData,
} from '../formation/formationTypes.ts'
import type {
  BattleCombatantSetup,
  BattleSetup,
} from './combatTypes.ts'

interface CreatePlayerBattleTeamInput {
  readonly battleConfig: BattleConfig
  readonly formation: FormationData
  readonly roster: readonly RosterCharacter[]
}

interface CreateEnemyBattleTeamInput {
  readonly battleConfig: BattleConfig
  readonly encounter: EncounterConfig
  readonly monsters: readonly MonsterConfig[]
}

interface CreateBattleSetupInput
  extends CreatePlayerBattleTeamInput, CreateEnemyBattleTeamInput {}

function mapFormationPosition(
  positionX: number,
  battleConfig: BattleConfig,
): number {
  const deploymentWidth =
    battleConfig.playerDeploymentMaximumX
    - battleConfig.playerDeploymentMinimumX

  return battleConfig.playerDeploymentMinimumX
    + deploymentWidth * positionX
}

function getEnemyPosition(
  enemyIndex: number,
  enemyCount: number,
  battleConfig: BattleConfig,
): number {
  if (enemyCount <= 1) {
    return battleConfig.enemyDeploymentMinimumX
  }

  const deploymentWidth =
    battleConfig.enemyDeploymentMaximumX
    - battleConfig.enemyDeploymentMinimumX

  return battleConfig.enemyDeploymentMinimumX
    + deploymentWidth * (enemyIndex / (enemyCount - 1))
}

export function createPlayerBattleTeam({
  battleConfig,
  formation,
  roster,
}: CreatePlayerBattleTeamInput): readonly BattleCombatantSetup[] {
  const rosterById = new Map(
    roster.map((character) => [character.id, character]),
  )

  return formation.slots.flatMap((slot) => {
    if (slot.characterId === null) {
      return []
    }

    const character = rosterById.get(slot.characterId)

    if (!character) {
      return []
    }

    if (requiresActiveSkillBranch(character.activeSkillProgress)) {
      throw new Error(
        `Character ${character.id} cannot enter battle: active skill branch is required at level ${character.activeSkillProgress.level}`,
      )
    }

    return [{
      instanceId: `player:${character.id}`,
      sourceId: character.id,
      displayName: character.name,
      teamId: 'player',
      side: 'left',
      positionX: mapFormationPosition(
        slot.positionX,
        battleConfig,
      ),
      unitWidth: battleConfig.defaultPlayerUnitWidth,
      stats: {
        ...character.stats,
      },
      basicAttackId: character.basicAttackId,
      activeSkillId: character.activeSkillId,
      activeSkillLevel: character.activeSkillProgress.level,
      activeSkillBranch: character.activeSkillProgress.branch,
      passiveAbilities: [{
        id: character.passiveAbilityId,
        level: character.passiveAbilityProgress.level,
      }],
    }]
  })
}

export function createEnemyBattleTeam({
  battleConfig,
  encounter,
  monsters,
}: CreateEnemyBattleTeamInput): readonly BattleCombatantSetup[] {
  const monsterById = new Map<string, MonsterConfig>()

  for (const monster of monsters) {
    if (monsterById.has(monster.id)) {
      throw new Error(
        `Encounter ${encounter.id} received duplicate monster config ${monster.id}`,
      )
    }

    monsterById.set(monster.id, monster)
  }

  return encounter.monsterIds.map((monsterId, enemyIndex) => {
    const monster = monsterById.get(monsterId)

    if (!monster) {
      throw new Error(
        `Encounter ${encounter.id} references unknown monster ${monsterId}`,
      )
    }

    return {
      instanceId:
        `${encounter.id}:enemy:${enemyIndex + 1}:${monster.id}`,
      sourceId: monster.id,
      displayName: monster.displayName,
      teamId: 'enemy',
      side: 'right',
      positionX: getEnemyPosition(
        enemyIndex,
        encounter.monsterIds.length,
        battleConfig,
      ),
      unitWidth: monster.unitWidth,
      stats: {
        ...monster.stats,
      },
      basicAttackId: monster.basicAttackId,
      activeSkillId: monster.activeSkillId,
      activeSkillLevel: monster.activeSkillLevel,
      activeSkillBranch: monster.activeSkillBranch,
      passiveAbilities: monster.passiveAbilities.map(
        (passiveAbility) => ({
          ...passiveAbility,
        }),
      ),
    }
  })
}

export function createBattleSetup({
  battleConfig,
  encounter,
  formation,
  monsters,
  roster,
}: CreateBattleSetupInput): BattleSetup {
  return {
    encounterId: encounter.id,
    teams: {
      player: createPlayerBattleTeam({
        battleConfig,
        formation,
        roster,
      }),
      enemy: createEnemyBattleTeam({
        battleConfig,
        encounter,
        monsters,
      }),
    },
  }
}
