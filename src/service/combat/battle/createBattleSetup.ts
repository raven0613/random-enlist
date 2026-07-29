import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import type {
  EncounterConfig,
} from '../../../configs/combat/encounterTypes.ts'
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
import {
  mapFormationPositionToBattlefield,
} from './mapFormationPosition.ts'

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

function getEnemyPosition(
  positionRatio: number,
  battleConfig: BattleConfig,
): number {
  const deploymentWidth =
    battleConfig.enemyDeploymentMaximumX
    - battleConfig.enemyDeploymentMinimumX

  return battleConfig.enemyDeploymentMinimumX
    + deploymentWidth * positionRatio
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
      portraitId: character.portraitId,
      rarity: character.rarity,
      teamId: 'player',
      side: 'left',
      positionX: mapFormationPositionToBattlefield(
        slot.positionX,
        'player',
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

  return encounter.enemies.map((enemy) => {
    const monster = monsterById.get(enemy.monsterId)

    if (!monster) {
      throw new Error(
        `Encounter ${encounter.id} references unknown monster ${enemy.monsterId}`,
      )
    }

    return {
      instanceId: enemy.instanceId,
      sourceId: monster.id,
      displayName: monster.displayName,
      portraitId: null,
      rarity: null,
      teamId: 'enemy',
      side: 'right',
      positionX: getEnemyPosition(
        enemy.positionRatio,
        battleConfig,
      ),
      unitWidth: monster.unitWidth,
      stats: {
        health:
          monster.stats.health
          * (
            enemy.statMultipliers?.health
            ?? enemy.statMultiplier
            ?? 1
          ),
        attack:
          monster.stats.attack
          * (
            enemy.statMultipliers?.attack
            ?? enemy.statMultiplier
            ?? 1
          ),
        defense:
          monster.stats.defense
          * (
            enemy.statMultipliers?.defense
            ?? enemy.statMultiplier
            ?? 1
          ),
        attacksPerSecond: monster.stats.attacksPerSecond,
        movementSpeed: monster.stats.movementSpeed,
      },
      basicAttackId: monster.basicAttackId,
      activeSkillId: monster.activeSkillId,
      activeSkillLevel: enemy.activeSkillLevel,
      activeSkillBranch: enemy.activeSkillBranch,
      passiveAbilities: enemy.passiveAbilities.map(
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
