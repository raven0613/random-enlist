import type {
  ChampionConfig,
} from '../../configs/champion/championConfig.ts'
import type {
  CharacterRaritySystemConfig,
} from '../../configs/character/characterRarities.ts'
import type {
  CharacterStatConfigs,
} from '../../configs/character/characterStats.ts'
import {
  PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
} from '../../configs/character/characterStats.ts'
import type {
  BattleConfig,
} from '../../configs/combat/battleConfig.ts'
import type {
  FormationConfig,
} from '../../configs/combat/formationConfig.ts'
import type {
  RosterCharacter,
} from '../character/characterTypes.ts'
import {
  requiresActiveSkillBranch,
} from '../character/activeSkillBranch.ts'
import {
  normalizeCharacterStatsToBudget,
} from '../character/stats/normalizeCharacterStatsToBudget.ts'
import type {
  BattleCombatantSetup,
  BattleSetup,
  BattleTeamId,
} from '../combat/battle/combatTypes.ts'
import {
  mapFormationPositionToBattlefield,
} from '../combat/battle/mapFormationPosition.ts'
import type {
  FormationData,
} from '../combat/formation/formationTypes.ts'
import type {
  ChampionChallengerSnapshot,
  ChampionMemberSnapshot,
  ChampionSnapshot,
} from './championTypes.ts'

interface CreateChallengerSnapshotInput {
  readonly fixedMovementSpeed: number
  readonly formation: FormationData
  readonly formationConfig: FormationConfig
  readonly raritySystem: CharacterRaritySystemConfig
  readonly roster: readonly RosterCharacter[]
  readonly snapshotIdPrefix: string
  readonly statConfigs: CharacterStatConfigs
}

interface CreateChampionBattleSetupInput {
  readonly battleConfig: BattleConfig
  readonly champion: ChampionSnapshot
  readonly challenger: ChampionChallengerSnapshot
}

interface CreateChampionSnapshotInput {
  readonly challenger: ChampionChallengerSnapshot
  readonly createdRoundSequence: number
  readonly rulesVersion: number
}

function cloneMember(
  member: ChampionMemberSnapshot,
): ChampionMemberSnapshot {
  return {
    ...member,
    stats: {
      ...member.stats,
    },
  }
}

function createStableSnapshotId(
  prefix: string,
  name: string,
  members: readonly ChampionMemberSnapshot[],
): string {
  const stableInput = [
    name,
    ...members.flatMap((member) => [
      member.id,
      member.name,
      member.rarity,
      member.formationPositionX,
      member.stats.health,
      member.stats.attack,
      member.stats.defense,
      member.stats.attacksPerSecond,
      member.stats.movementSpeed,
      member.basicAttackId,
      member.activeSkillId,
      member.activeSkillLevel,
      member.activeSkillBranch ?? 'none',
      member.passiveAbilityId,
      member.passiveAbilityLevel,
    ]),
  ].join('|')
  let hash = 2_166_136_261

  for (const character of stableInput) {
    hash ^= character.charCodeAt(0)
    hash = Math.imul(hash, 16_777_619)
  }

  return `${prefix}:${(hash >>> 0).toString(36)}`
}

export function createDefaultChampionSnapshot(
  config: ChampionConfig,
): ChampionSnapshot {
  return {
    ...config.defaultChampion,
    rulesVersion: config.rulesVersion,
    members: config.defaultChampion.members.map((member) =>
      cloneMember({
        ...member,
        stats: {
          ...member.stats,
          movementSpeed:
            PLAYER_CHARACTER_BASE_MOVEMENT_SPEED,
        },
      })
    ),
  }
}

export function createChampionChallengerSnapshot({
  fixedMovementSpeed,
  formation,
  formationConfig,
  raritySystem,
  roster,
  snapshotIdPrefix,
  statConfigs,
}: CreateChallengerSnapshotInput): ChampionChallengerSnapshot {
  const assignedSlots = formation.slots.filter(
    ({ characterId }) => characterId !== null,
  )

  if (
    assignedSlots.length
    !== formationConfig.maxPlayerFormationSize
  ) {
    throw new Error(
      `Cannot create champion challenger ${snapshotIdPrefix}: formation requires ${formationConfig.maxPlayerFormationSize} members`,
    )
  }

  const rosterById = new Map(
    roster.map((character) => [character.id, character]),
  )
  const members = assignedSlots.map((slot) => {
    const character = slot.characterId
      ? rosterById.get(slot.characterId)
      : undefined

    if (!character) {
      throw new Error(
        `Cannot create champion challenger ${snapshotIdPrefix}: character ${slot.characterId ?? 'missing'} is unavailable`,
      )
    }

    if (requiresActiveSkillBranch(character.activeSkillProgress)) {
      throw new Error(
        `Cannot create champion challenger ${snapshotIdPrefix}: character ${character.id} requires an active skill branch`,
      )
    }

    return {
      id: character.id,
      name: character.name,
      portraitId: character.portraitId,
      professionId: character.professionId,
      rarity: character.rarity,
      formationPositionX: slot.positionX,
      stats: normalizeCharacterStatsToBudget({
        fixedMovementSpeed,
        sourceStats: character.stats,
        statConfigs,
        targetBudget: raritySystem.standardStatBudget,
      }),
      basicAttackId: character.basicAttackId,
      activeSkillId: character.activeSkillId,
      activeSkillLevel: character.activeSkillProgress.level,
      activeSkillBranch: character.activeSkillProgress.branch,
      passiveAbilityId: character.passiveAbilityId,
      passiveAbilityLevel: character.passiveAbilityProgress.level,
    }
  })

  return {
    id: createStableSnapshotId(
      snapshotIdPrefix,
      formation.name,
      members,
    ),
    name: formation.name,
    members,
  }
}

function createBattleMember(
  member: ChampionMemberSnapshot,
  memberIndex: number,
  snapshotId: string,
  teamId: BattleTeamId,
  battleConfig: BattleConfig,
): BattleCombatantSetup {
  return {
    instanceId:
      `${teamId}:${snapshotId}:${memberIndex + 1}:${member.id}`,
    sourceId: member.id,
    displayName: member.name,
    portraitId: member.portraitId,
    rarity: member.rarity,
    teamId,
    side: teamId === 'player' ? 'left' : 'right',
    positionX: mapFormationPositionToBattlefield(
      member.formationPositionX,
      teamId,
      battleConfig,
    ),
    unitWidth: battleConfig.defaultPlayerUnitWidth,
    stats: {
      ...member.stats,
    },
    basicAttackId: member.basicAttackId,
    activeSkillId: member.activeSkillId,
    activeSkillLevel: member.activeSkillLevel,
    activeSkillBranch: member.activeSkillBranch,
    passiveAbilities: [{
      id: member.passiveAbilityId,
      level: member.passiveAbilityLevel,
    }],
    defenseProfile: null,
  }
}

export function createChampionBattleSetup({
  battleConfig,
  champion,
  challenger,
}: CreateChampionBattleSetupInput): BattleSetup {
  return {
    encounterId:
      `champion:${champion.rulesVersion}:`
      + `${champion.id}:${challenger.id}`,
    scenario: {
      type: 'arena',
    },
    teams: {
      player: challenger.members.map((member, index) =>
        createBattleMember(
          member,
          index,
          challenger.id,
          'player',
          battleConfig,
        )
      ),
      enemy: champion.members.map((member, index) =>
        createBattleMember(
          member,
          index,
          champion.id,
          'enemy',
          battleConfig,
        )
      ),
    },
  }
}

export function createChampionSnapshotFromVictory({
  challenger,
  createdRoundSequence,
  rulesVersion,
}: CreateChampionSnapshotInput): ChampionSnapshot {
  return {
    id: `champion:${challenger.id}`,
    rulesVersion,
    name: challenger.name,
    createdRoundSequence,
    roundsDefended: 0,
    members: challenger.members.map(cloneMember),
  }
}
