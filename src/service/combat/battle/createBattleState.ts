import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import type {
  BattleCombatantSetup,
  BattleOutcome,
  BattleSetup,
  BattleState,
} from './combatTypes.ts'
import {
  resolveActiveSkillConfig,
} from '../skills/resolveActiveSkillConfig.ts'
import {
  resolvePassiveAbilityConfig,
} from '../passives/resolvePassiveAbilityConfig.ts'
import {
  applyPassiveStatModifiers,
  createPassiveCombatProfile,
} from '../passives/passiveModifiers.ts'
import {
  createPassiveRuntimeState,
} from '../passives/passiveRuntimeState.ts'

function validateCombatant(
  combatant: BattleCombatantSetup,
  battleConfig: BattleConfig,
): void {
  const context = `Combatant ${combatant.instanceId}`
  const numericValues = {
    positionX: combatant.positionX,
    unitWidth: combatant.unitWidth,
    health: combatant.stats.health,
    attack: combatant.stats.attack,
    defense: combatant.stats.defense,
    attacksPerSecond: combatant.stats.attacksPerSecond,
    movementSpeed: combatant.stats.movementSpeed,
  }

  for (const [fieldName, fieldValue] of Object.entries(numericValues)) {
    if (!Number.isFinite(fieldValue)) {
      throw new Error(`${context} has non-finite ${fieldName}`)
    }
  }

  if (
    combatant.positionX < battleConfig.battlefieldMinimumX
    || combatant.positionX > battleConfig.battlefieldMaximumX
  ) {
    throw new Error(`${context} starts outside the battlefield`)
  }

  if (
    combatant.unitWidth <= 0
    || combatant.stats.health <= 0
    || combatant.stats.attack < 0
    || combatant.stats.defense < 0
    || combatant.stats.attacksPerSecond <= 0
    || combatant.stats.movementSpeed <= 0
  ) {
    throw new Error(`${context} has invalid combat values`)
  }
}

function getInitialOutcome(
  playerCount: number,
  enemyCount: number,
): BattleOutcome | null {
  if (playerCount === 0) {
    return 'player_defeat'
  }

  if (enemyCount === 0) {
    return 'player_victory'
  }

  return null
}

export function createBattleState(
  setup: BattleSetup,
  battleConfig: BattleConfig,
): BattleState {
  const allCombatants = [
    ...setup.teams.player,
    ...setup.teams.enemy,
  ]
  const instanceIds = allCombatants.map(
    ({ instanceId }) => instanceId,
  )

  if (new Set(instanceIds).size !== instanceIds.length) {
    throw new Error(
      `Battle ${setup.encounterId} has duplicate combatant instance ids`,
    )
  }

  for (const combatant of allCombatants) {
    validateCombatant(combatant, battleConfig)
  }

  const outcome = getInitialOutcome(
    setup.teams.player.length,
    setup.teams.enemy.length,
  )

  return {
    encounterId: setup.encounterId,
    phase: outcome === null ? 'fighting' : 'finished',
    outcome,
    simulationTimeSeconds: 0,
    settlementElapsedSeconds: 0,
    nextEffectSequence: 1,
    projectiles: [],
    areas: [],
    combatants: allCombatants.map((combatant) => {
      const resolvedPassiveAbilities =
        combatant.passiveAbilities.map(
          ({ id, level }) =>
            resolvePassiveAbilityConfig({
              level,
              passiveAbilityId: id,
            }),
        )
      const passiveCombatProfile =
        createPassiveCombatProfile(
          resolvedPassiveAbilities,
        )
      const stats = applyPassiveStatModifiers(
        combatant.stats,
        passiveCombatProfile,
      )

      return {
        ...combatant,
        resolvedActiveSkill: resolveActiveSkillConfig({
          branch: combatant.activeSkillBranch,
          level: combatant.activeSkillLevel,
          skillId: combatant.activeSkillId,
        }),
        resolvedPassiveAbilities,
        passiveCombatProfile,
        passiveRuntimeState: createPassiveRuntimeState(),
        stats,
        passiveAbilities: combatant.passiveAbilities.map(
          (passiveAbility) => ({
            ...passiveAbility,
          }),
        ),
        currentHealth: stats.health,
        basicAttackProgress: 0,
        activeSkillProgress:
          passiveCombatProfile.activeSkillProgressFloor,
        targetId: null,
        persistentSkillTargetId: null,
        facing:
          combatant.side === 'left' ? 'right' : 'left',
        statuses: [],
        consumedBattleMechanicIds: [],
        currentAction: null,
        actionLockRemainingSeconds: 0,
        isAlive: true,
      }
    }),
  }
}
