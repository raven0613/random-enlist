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
  BattleWaveSetup,
} from './combatTypes.ts'
import {
  mapDefenseEnemyPositionToBattlefield,
  mapDefensePlayerPositionToBattlefield,
} from './mapFormationPosition.ts'

interface CreatePlayerBattleTeamInput {
  readonly battleConfig: BattleConfig
  readonly formation: FormationData
  readonly roster: readonly RosterCharacter[]
}

interface CreateEnemyBattleWavesInput {
  readonly battleConfig: BattleConfig
  readonly encounter: EncounterConfig
  readonly monsters: readonly MonsterConfig[]
}

interface CreateBattleSetupInput
  extends CreatePlayerBattleTeamInput, CreateEnemyBattleWavesInput {}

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
      positionX: mapDefensePlayerPositionToBattlefield(
        slot.positionX,
        battleConfig.defaultPlayerUnitWidth,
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
      defenseProfile: null,
    }]
  })
}

export function createEnemyBattleWaves({
  battleConfig,
  encounter,
  monsters,
}: CreateEnemyBattleWavesInput): readonly BattleWaveSetup[] {
  const monsterById = new Map<string, MonsterConfig>()

  for (const monster of monsters) {
    if (monsterById.has(monster.id)) {
      throw new Error(
        `Encounter ${encounter.id} received duplicate monster config ${monster.id}`,
      )
    }

    monsterById.set(monster.id, monster)
  }

  return encounter.waves.map((wave) => ({
    id: wave.id,
    arrivalTimeSeconds: wave.arrivalTimeSeconds,
    combatants: wave.enemies.map((enemy) => {
      const monster = monsterById.get(enemy.monsterId)

      if (!monster) {
        throw new Error(
          `Encounter ${encounter.id} wave ${wave.id} references unknown monster ${enemy.monsterId}`,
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
        positionX: mapDefenseEnemyPositionToBattlefield(
          enemy.positionRatio,
          monster.unitWidth,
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
        defenseProfile: monster.defenseProfile,
      }
    }),
  }))
}

export function createBattleSetup({
  battleConfig,
  encounter,
  formation,
  monsters,
  roster,
}: CreateBattleSetupInput): BattleSetup {
  const waves = createEnemyBattleWaves({
    battleConfig,
    encounter,
    monsters,
  })

  return {
    encounterId: encounter.id,
    scenario: {
      type: 'defense',
      waves,
      outpostMaximumDurability:
        battleConfig.defenseOutpostBaseDurability,
    },
    teams: {
      player: createPlayerBattleTeam({
        battleConfig,
        formation,
        roster,
      }),
      enemy: [],
    },
  }
}
