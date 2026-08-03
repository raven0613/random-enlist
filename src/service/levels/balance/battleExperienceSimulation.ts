import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import {
  BattleRunner,
} from '../../combat/battle/BattleRunner.ts'
import type {
  BattleCombatantSetup,
  BattleEvent,
  BattleOutcome,
  BattleSetup,
  BattleState,
} from '../../combat/battle/combatTypes.ts'
import {
  getNegativeStatusCategories,
} from '../../combat/statuses/statusCategories.ts'

export interface BattleExperienceSummary {
  readonly outcome: BattleOutcome
  readonly simulationTimeSeconds: number
  readonly startedWaveCount: number
  readonly clearedWaveCount: number
  readonly waveOverlapSeconds: number
  readonly maximumLivingEnemyCount: number
  readonly remainingEnemyCount: number
  readonly remainingEnemyHealthRatio: number
  readonly firstPlayerDefeatTimeSeconds: number | null
  readonly survivingPlayerCount: number
  readonly playerHealthRatio: number
  readonly leftmostPlayerPositionX: number
  readonly firstOutpostDamageTimeSeconds: number | null
  readonly minimumOutpostDurability: number | null
  readonly remainingOutpostDurability: number | null
  readonly focusSkillCastCount: number
  readonly focusSkillCastTargetStatusCategoryCounts:
    Readonly<Record<string, number>>
  readonly focusSkillEffectiveHitCount: number
  readonly focusSkillDamage: number
  readonly focusSkillDefeatCount: number
  readonly focusMaximumStepDamage: number
  readonly focusMaximumStepDefeatCount: number
  readonly focusMaximumStepEffectiveHitCount: number
  readonly focusHealing: number
  readonly focusShieldApplied: number
  readonly focusForcedDisplacementDistance: number
  readonly focusStatusApplicationCount: number
  readonly focusStatusApplicationCounts: Readonly<Record<string, number>>
  readonly focusPeriodicTickCounts: Readonly<Record<string, number>>
  readonly otherPlayerSkillCastCount: number
  readonly enemySkillCastCount: number
  readonly enemyBasicAttackCount: number
  readonly playerDamageTaken: number
}

interface SimulateBattleExperienceInput {
  readonly battleConfig: BattleConfig
  readonly focusCombatantId: string
  readonly maximumStepCount: number
  readonly setup: BattleSetup
}

interface FocusMetrics {
  focusSkillCastCount: number
  focusSkillCastTargetStatusCategoryCounts: Record<string, number>
  focusSkillEffectiveHitCount: number
  focusSkillDamage: number
  focusSkillDefeatCount: number
  focusMaximumStepDamage: number
  focusMaximumStepDefeatCount: number
  focusMaximumStepEffectiveHitCount: number
  focusHealing: number
  focusShieldApplied: number
  focusForcedDisplacementDistance: number
  focusStatusApplicationCount: number
  focusStatusApplicationCounts: Record<string, number>
  focusPeriodicTickCounts: Record<string, number>
  otherPlayerSkillCastCount: number
  enemySkillCastCount: number
  enemyBasicAttackCount: number
  playerDamageTaken: number
}

function getEnemySetups(
  setup: BattleSetup,
): readonly BattleCombatantSetup[] {
  if (setup.scenario.type === 'arena') {
    return setup.teams.enemy
  }

  return [
    ...setup.teams.enemy,
    ...setup.scenario.waves.flatMap(({ combatants }) => combatants),
  ]
}

function calculateHealthRatio(
  combatants: readonly {
    readonly currentHealth: number
    readonly stats: { readonly health: number }
  }[],
): number {
  const maximumHealth = combatants.reduce(
    (total, combatant) => total + combatant.stats.health,
    0,
  )

  if (maximumHealth <= 0) {
    return 0
  }

  return combatants.reduce(
    (total, combatant) =>
      total + Math.max(0, combatant.currentHealth),
    0,
  ) / maximumHealth
}

function updateFocusMetrics(
  metrics: FocusMetrics,
  events: readonly BattleEvent[],
  focusCombatantId: string,
  playerIds: ReadonlySet<string>,
  preStepSnapshot: BattleState,
): void {
  let stepDamage = 0
  let stepDefeatCount = 0
  let stepEffectiveHitCount = 0

  for (const event of events) {
    if (event.type === 'active_skill_started') {
      if (event.casterId === focusCombatantId) {
        metrics.focusSkillCastCount += 1
        const target = preStepSnapshot.combatants.find(
          ({ instanceId }) => instanceId === event.targetId,
        )
        const categoryCount = target
          ? getNegativeStatusCategories(target.statuses).size
          : 0
        const categoryKey = String(categoryCount)
        metrics.focusSkillCastTargetStatusCategoryCounts[
          categoryKey
        ] = (
          metrics.focusSkillCastTargetStatusCategoryCounts[
            categoryKey
          ] ?? 0
        ) + 1
      } else if (playerIds.has(event.casterId)) {
        metrics.otherPlayerSkillCastCount += 1
      } else {
        metrics.enemySkillCastCount += 1
      }
      continue
    }

    if (event.type === 'basic_attack') {
      if (!playerIds.has(event.attackerId)) {
        metrics.enemyBasicAttackCount += 1
      }
      continue
    }

    if (
      event.type === 'damage'
    ) {
      if (playerIds.has(event.targetId)) {
        metrics.playerDamageTaken += event.actualHealthDamage
      }
      if (
        event.sourceId === focusCombatantId
        && event.damageSource.type === 'active_skill'
      ) {
        metrics.focusSkillDamage += event.actualHealthDamage
        stepDamage += event.finalDamage
        const isEffectiveHit =
          event.actualHealthDamage > 0 || event.shieldAbsorbed > 0
        metrics.focusSkillEffectiveHitCount += isEffectiveHit ? 1 : 0
        stepEffectiveHitCount += isEffectiveHit ? 1 : 0
        metrics.focusSkillDefeatCount += event.defeated ? 1 : 0
        stepDefeatCount += event.defeated ? 1 : 0
      }
      continue
    }

    if (
      event.type === 'healing'
      && event.sourceId === focusCombatantId
      && event.effectSource.type === 'active_skill'
    ) {
      metrics.focusHealing += event.amount
      continue
    }

    if (
      event.type === 'shield_applied'
      && event.sourceId === focusCombatantId
      && event.effectSource.type === 'active_skill'
    ) {
      metrics.focusShieldApplied += event.amount
      continue
    }

    if (
      event.type === 'forced_displacement'
      && event.sourceId === focusCombatantId
    ) {
      metrics.focusForcedDisplacementDistance +=
        Math.abs(event.distance)
      continue
    }

    if (
      event.type === 'status_applied'
      && event.sourceId === focusCombatantId
    ) {
      metrics.focusStatusApplicationCount += 1
      metrics.focusStatusApplicationCounts[event.statusId] =
        (metrics.focusStatusApplicationCounts[event.statusId] ?? 0)
        + 1
      continue
    }

    if (
      event.type === 'periodic_tick'
      && event.sourceId === focusCombatantId
    ) {
      metrics.focusPeriodicTickCounts[event.statusId] =
        (metrics.focusPeriodicTickCounts[event.statusId] ?? 0)
        + 1
    }
  }

  metrics.focusMaximumStepDamage = Math.max(
    metrics.focusMaximumStepDamage,
    stepDamage,
  )
  metrics.focusMaximumStepDefeatCount = Math.max(
    metrics.focusMaximumStepDefeatCount,
    stepDefeatCount,
  )
  metrics.focusMaximumStepEffectiveHitCount = Math.max(
    metrics.focusMaximumStepEffectiveHitCount,
    stepEffectiveHitCount,
  )
}

function countClearedWaves(
  setup: BattleSetup,
  snapshot: BattleState,
  startedWaveIds: ReadonlySet<string>,
): number {
  if (setup.scenario.type !== 'defense') {
    return 0
  }

  const combatantsById = new Map(
    snapshot.combatants.map((combatant) => [
      combatant.instanceId,
      combatant,
    ]),
  )

  return setup.scenario.waves.filter((wave) =>
    startedWaveIds.has(wave.id)
    && wave.combatants.every((combatant) =>
      combatantsById.get(combatant.instanceId)?.isAlive === false
    )
  ).length
}

function getLivingWaveCount(
  setup: BattleSetup,
  snapshot: BattleState,
): number {
  if (setup.scenario.type !== 'defense') {
    return 0
  }

  const livingEnemyIds = new Set(
    snapshot.combatants.flatMap((combatant) =>
      combatant.teamId === 'enemy' && combatant.isAlive
        ? [combatant.instanceId]
        : []
    ),
  )

  return setup.scenario.waves.filter((wave) =>
    wave.combatants.some(({ instanceId }) =>
      livingEnemyIds.has(instanceId)
    )
  ).length
}

function createRemainingEnemyMetrics(
  enemySetups: readonly BattleCombatantSetup[],
  snapshot: BattleState,
): {
  readonly remainingEnemyCount: number
  readonly remainingEnemyHealthRatio: number
} {
  const combatantsById = new Map(
    snapshot.combatants.map((combatant) => [
      combatant.instanceId,
      combatant,
    ]),
  )
  const remainingEnemies = enemySetups.map((enemy) => {
    const combatant = combatantsById.get(enemy.instanceId)

    return {
      currentHealth: combatant?.currentHealth ?? enemy.stats.health,
      stats: enemy.stats,
    }
  })

  return {
    remainingEnemyCount: remainingEnemies.filter(
      ({ currentHealth }) => currentHealth > 0,
    ).length,
    remainingEnemyHealthRatio:
      calculateHealthRatio(remainingEnemies),
  }
}

export function simulateBattleExperience({
  battleConfig,
  focusCombatantId,
  maximumStepCount,
  setup,
}: SimulateBattleExperienceInput): BattleExperienceSummary {
  if (!setup.teams.player.some(
    ({ instanceId }) => instanceId === focusCombatantId,
  )) {
    throw new Error(
      `Battle ${setup.encounterId} has no focus combatant ${focusCombatantId}`,
    )
  }

  const runner = new BattleRunner(setup, battleConfig)
  const playerIds = new Set(
    setup.teams.player.map(({ instanceId }) => instanceId),
  )
  const enemySetups = getEnemySetups(setup)
  const startedWaveIds = new Set<string>()
  const focusMetrics: FocusMetrics = {
    focusSkillCastCount: 0,
    focusSkillCastTargetStatusCategoryCounts: {},
    focusSkillEffectiveHitCount: 0,
    focusSkillDamage: 0,
    focusSkillDefeatCount: 0,
    focusMaximumStepDamage: 0,
    focusMaximumStepDefeatCount: 0,
    focusMaximumStepEffectiveHitCount: 0,
    focusHealing: 0,
    focusShieldApplied: 0,
    focusForcedDisplacementDistance: 0,
    focusStatusApplicationCount: 0,
    focusStatusApplicationCounts: {},
    focusPeriodicTickCounts: {},
    otherPlayerSkillCastCount: 0,
    enemySkillCastCount: 0,
    enemyBasicAttackCount: 0,
    playerDamageTaken: 0,
  }
  let firstPlayerDefeatTimeSeconds: number | null = null
  let firstOutpostDamageTimeSeconds: number | null = null
  let minimumOutpostDurability: number | null = null
  let maximumLivingEnemyCount = 0
  let waveOverlapSeconds = 0
  let leftmostPlayerPositionX = Number.POSITIVE_INFINITY

  for (let step = 0; step < maximumStepCount; step += 1) {
    const preStepSnapshot = runner.getSnapshot()
    const events = runner.advance(battleConfig.fixedStepSeconds)
    const snapshot = runner.getSnapshot()

    updateFocusMetrics(
      focusMetrics,
      events,
      focusCombatantId,
      playerIds,
      preStepSnapshot,
    )

    for (const event of events) {
      if (event.type === 'wave_started') {
        startedWaveIds.add(event.waveId)
      }

      if (
        firstPlayerDefeatTimeSeconds === null
        && event.type === 'combatant_defeated'
        && playerIds.has(event.combatantId)
      ) {
        firstPlayerDefeatTimeSeconds =
          snapshot.simulationTimeSeconds
      }

      if (
        firstOutpostDamageTimeSeconds === null
        && event.type === 'outpost_damaged'
      ) {
        firstOutpostDamageTimeSeconds =
          snapshot.simulationTimeSeconds
      }
    }

    const livingEnemies = snapshot.combatants.filter(
      ({ isAlive, teamId }) => isAlive && teamId === 'enemy',
    )
    const livingPlayers = snapshot.combatants.filter(
      ({ isAlive, teamId }) => isAlive && teamId === 'player',
    )

    maximumLivingEnemyCount = Math.max(
      maximumLivingEnemyCount,
      livingEnemies.length,
    )
    if (getLivingWaveCount(setup, snapshot) > 1) {
      waveOverlapSeconds += battleConfig.fixedStepSeconds
    }
    for (const player of livingPlayers) {
      leftmostPlayerPositionX = Math.min(
        leftmostPlayerPositionX,
        player.positionX,
      )
    }

    if (snapshot.scenario.type === 'defense') {
      minimumOutpostDurability = Math.min(
        minimumOutpostDurability
          ?? snapshot.scenario.outpost.currentDurability,
        snapshot.scenario.outpost.currentDurability,
      )
    }

    if (snapshot.phase !== 'finished') {
      continue
    }

    if (snapshot.outcome === null) {
      throw new Error(
        `Battle ${setup.encounterId} finished without an outcome`,
      )
    }

    const players = snapshot.combatants.filter(
      ({ teamId }) => teamId === 'player',
    )
    const remainingEnemyMetrics = createRemainingEnemyMetrics(
      enemySetups,
      snapshot,
    )

    return {
      outcome: snapshot.outcome,
      simulationTimeSeconds: snapshot.simulationTimeSeconds,
      startedWaveCount: startedWaveIds.size,
      clearedWaveCount: countClearedWaves(
        setup,
        snapshot,
        startedWaveIds,
      ),
      waveOverlapSeconds,
      maximumLivingEnemyCount,
      ...remainingEnemyMetrics,
      firstPlayerDefeatTimeSeconds,
      survivingPlayerCount: players.filter(
        ({ isAlive }) => isAlive,
      ).length,
      playerHealthRatio: calculateHealthRatio(players),
      leftmostPlayerPositionX:
        Number.isFinite(leftmostPlayerPositionX)
          ? leftmostPlayerPositionX
          : 0,
      firstOutpostDamageTimeSeconds,
      minimumOutpostDurability,
      remainingOutpostDurability:
        snapshot.scenario.type === 'defense'
          ? snapshot.scenario.outpost.currentDurability
          : null,
      ...focusMetrics,
    }
  }

  throw new Error(
    `Battle ${setup.encounterId} exceeded ${maximumStepCount} fixed steps`,
  )
}
