import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import type {
  BattleCombatantSetup,
  BattleSetup,
} from '../../../src/service/combat/battle/combatTypes.ts'

interface CombatantOverrides
  extends Omit<Partial<BattleCombatantSetup>, 'stats'> {
  readonly stats?: Partial<BattleCombatantSetup['stats']>
}

export function createCombatantSetup(
  overrides: CombatantOverrides = {},
): BattleCombatantSetup {
  const teamId = overrides.teamId ?? 'player'
  const instanceId =
    overrides.instanceId ?? `${teamId}-combatant`

  return {
    instanceId,
    sourceId: overrides.sourceId ?? instanceId,
    displayName: overrides.displayName ?? instanceId,
    portraitId: overrides.portraitId ?? (
      teamId === 'player' ? 'ember' : null
    ),
    rarity: overrides.rarity ?? (
      teamId === 'player' ? 'R' : null
    ),
    teamId,
    side: overrides.side ?? (
      teamId === 'player' ? 'left' : 'right'
    ),
    positionX: overrides.positionX ?? (
      teamId === 'player'
        ? BATTLE_CONFIG.playerDeploymentMinimumX
        : BATTLE_CONFIG.enemyDeploymentMinimumX
    ),
    unitWidth: overrides.unitWidth
      ?? BATTLE_CONFIG.defaultPlayerUnitWidth,
    stats: {
      health: overrides.stats?.health ?? 100,
      attack: overrides.stats?.attack ?? 10,
      defense: overrides.stats?.defense ?? 5,
      attacksPerSecond: overrides.stats?.attacksPerSecond ?? 1,
      movementSpeed: overrides.stats?.movementSpeed ?? 100,
    },
    basicAttackId: overrides.basicAttackId ?? 'slash',
    activeSkillId: overrides.activeSkillId ?? 'arc_cannon',
    activeSkillLevel: overrides.activeSkillLevel ?? 1,
    activeSkillBranch: overrides.activeSkillBranch ?? null,
    passiveAbilities: overrides.passiveAbilities ?? [],
    defenseProfile: overrides.defenseProfile ?? null,
  }
}

export function createBattleSetup(
  playerCombatants: readonly BattleCombatantSetup[],
  enemyCombatants: readonly BattleCombatantSetup[],
): BattleSetup {
  return {
    encounterId: 'test-encounter',
    scenario: {
      type: 'arena',
    },
    teams: {
      player: playerCombatants,
      enemy: enemyCombatants,
    },
  }
}
