import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import type {
  BattleCombatantSetup,
  BattleOutcome,
  BattleScenarioState,
  BattleSetup,
  BattleState,
  CombatantState,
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
    combatant.positionX - combatant.unitWidth / 2
      < battleConfig.battlefieldMinimumX
    || combatant.positionX + combatant.unitWidth / 2
      > battleConfig.battlefieldMaximumX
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

  if (
    combatant.defenseProfile !== null
    && (
      combatant.teamId !== 'enemy'
      || combatant.defenseProfile.breakthroughCount < 0
      || !Number.isInteger(
        combatant.defenseProfile.breakthroughCount,
      )
      || combatant.defenseProfile.outpostAttack
        .initialWindupSeconds <= 0
      || combatant.defenseProfile.outpostAttack
        .repeatIntervalSeconds <= 0
    )
  ) {
    throw new Error(`${context} has invalid defense profile`)
  }
}

function validateScenario(
  setup: BattleSetup,
): void {
  if (setup.scenario.type === 'arena') {
    return
  }

  if (setup.teams.enemy.length > 0) {
    throw new Error(
      `Defense battle ${setup.encounterId} must place enemies in waves`,
    )
  }

  if (setup.scenario.waves.length === 0) {
    throw new Error(
      `Defense battle ${setup.encounterId} has no waves`,
    )
  }

  if (
    !Number.isInteger(setup.scenario.outpostMaximumDurability)
    || setup.scenario.outpostMaximumDurability <= 0
  ) {
    throw new Error(
      `Defense battle ${setup.encounterId} has invalid outpost durability`,
    )
  }

  const waveIds = setup.scenario.waves.map(({ id }) => id)

  if (new Set(waveIds).size !== waveIds.length) {
    throw new Error(
      `Defense battle ${setup.encounterId} has duplicate wave ids`,
    )
  }

  if (setup.scenario.waves[0]?.arrivalTimeSeconds !== 0) {
    throw new Error(
      `Defense battle ${setup.encounterId} first wave must arrive at time zero`,
    )
  }

  let previousArrivalTime = 0

  for (const wave of setup.scenario.waves) {
    if (
      !Number.isFinite(wave.arrivalTimeSeconds)
      || wave.arrivalTimeSeconds < 0
    ) {
      throw new Error(
        `Defense battle ${setup.encounterId} wave ${wave.id} has invalid arrival time`,
      )
    }

    if (wave.arrivalTimeSeconds < previousArrivalTime) {
      throw new Error(
        `Defense battle ${setup.encounterId} wave arrival times must be non-decreasing`,
      )
    }

    if (wave.combatants.length === 0) {
      throw new Error(
        `Defense battle ${setup.encounterId} wave ${wave.id} has no combatants`,
      )
    }

    if (wave.combatants.some(({ teamId }) => teamId !== 'enemy')) {
      throw new Error(
        `Defense battle ${setup.encounterId} wave ${wave.id} contains a non-enemy combatant`,
      )
    }

    if (wave.combatants.some(({ defenseProfile }) =>
      defenseProfile === null
    )) {
      throw new Error(
        `Defense battle ${setup.encounterId} wave ${wave.id} contains an enemy without a defense profile`,
      )
    }

    previousArrivalTime = wave.arrivalTimeSeconds
  }
}

function getInitialOutcome(
  setup: BattleSetup,
): BattleOutcome | null {
  if (setup.teams.player.length === 0) {
    return 'player_defeat'
  }

  if (
    setup.scenario.type === 'arena'
    && setup.teams.enemy.length === 0
  ) {
    return 'player_victory'
  }

  return null
}

function createScenarioState(
  setup: BattleSetup,
  battleConfig: BattleConfig,
): BattleScenarioState {
  if (setup.scenario.type === 'arena') {
    return {
      type: 'arena',
    }
  }

  return {
    type: 'defense',
    waves: setup.scenario.waves.map((wave) => ({
      ...wave,
      combatants: wave.combatants.map((combatant) => ({
        ...combatant,
        stats: {
          ...combatant.stats,
        },
        passiveAbilities: combatant.passiveAbilities.map(
          (passiveAbility) => ({
            ...passiveAbility,
          }),
        ),
      })),
    })),
    nextWaveIndex: 0,
    enemyClearStartedAtSeconds: 0,
    outpost: {
      positionX: battleConfig.defenseOutpostPositionX,
      unitWidth: battleConfig.defenseOutpostUnitWidth,
      currentDurability:
        setup.scenario.outpostMaximumDurability,
      maximumDurability:
        setup.scenario.outpostMaximumDurability,
    },
  }
}

export function createCombatantState(
  combatant: BattleCombatantSetup,
  battleConfig: BattleConfig,
  movementMinimumX = battleConfig.battlefieldMinimumX,
): CombatantState {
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
    movementMinimumX,
    movementMaximumX: battleConfig.battlefieldMaximumX,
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
    naturalInterceptorId: null,
    tauntSourceId: null,
    firstAttackerId: null,
    hasEvaluatedFirstAttacker: false,
    remainingBreakthroughs:
      combatant.defenseProfile?.breakthroughCount ?? 0,
    isAlive: true,
  }
}

export function createBattleState(
  setup: BattleSetup,
  battleConfig: BattleConfig,
): BattleState {
  validateScenario(setup)

  const pendingWaveCombatants =
    setup.scenario.type === 'defense'
      ? setup.scenario.waves.flatMap(
          ({ combatants }) => combatants,
        )
      : []
  const allConfiguredCombatants = [
    ...setup.teams.player,
    ...setup.teams.enemy,
    ...pendingWaveCombatants,
  ]
  const instanceIds = allConfiguredCombatants.map(
    ({ instanceId }) => instanceId,
  )

  if (new Set(instanceIds).size !== instanceIds.length) {
    throw new Error(
      `Battle ${setup.encounterId} has duplicate combatant instance ids`,
    )
  }

  for (const combatant of allConfiguredCombatants) {
    validateCombatant(combatant, battleConfig)
  }

  const outcome = getInitialOutcome(setup)
  const initialCombatants = [
    ...setup.teams.player,
    ...setup.teams.enemy,
  ]

  return {
    encounterId: setup.encounterId,
    scenario: createScenarioState(setup, battleConfig),
    phase: outcome === null ? 'fighting' : 'finished',
    outcome,
    simulationTimeSeconds: 0,
    settlementElapsedSeconds: 0,
    nextEffectSequence: 1,
    projectiles: [],
    areas: [],
    combatants: initialCombatants.map((combatant) =>
      createCombatantState(
        combatant,
        battleConfig,
        setup.scenario.type === 'defense'
          ? battleConfig.defenseOutpostPositionX
            + battleConfig.defenseOutpostUnitWidth / 2
          : battleConfig.battlefieldMinimumX,
      )
    ),
  }
}
