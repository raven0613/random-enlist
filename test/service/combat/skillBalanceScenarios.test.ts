import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  ActiveSkillBranch,
  ActiveSkillId,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  ACTIVE_SKILLS,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  BattleRunner,
} from '../../../src/service/combat/battle/BattleRunner.ts'
import {
  resolveCompletedActiveSkills,
} from '../../../src/service/combat/battle/advanceActiveSkills.ts'
import {
  createBattleState,
} from '../../../src/service/combat/battle/createBattleState.ts'
import type {
  BattleCombatantSetup,
  BattleEvent,
  BattleSetup,
} from '../../../src/service/combat/battle/combatTypes.ts'
import {
  createBattleSetup,
  createCombatantSetup,
} from './battleTestFixtures.ts'

interface BalanceScenario {
  readonly focusSkillId: ActiveSkillId
  readonly name: string
  readonly setup: BattleSetup
}

const DURABLE_STATS = {
  attack: 100,
  attacksPerSecond: 0.2,
  defense: 0,
  health: 20_000,
  movementSpeed: 1,
} as const

function createFocus(
  skillId: ActiveSkillId,
  branch: ActiveSkillBranch,
  positionX: number,
): BattleCombatantSetup {
  return createCombatantSetup({
    activeSkillBranch: branch,
    activeSkillId: skillId,
    activeSkillLevel: 8,
    instanceId: `focus-${skillId}`,
    positionX,
    stats: DURABLE_STATS,
  })
}

function createAlly(
  instanceId: string,
  positionX: number,
): BattleCombatantSetup {
  return createCombatantSetup({
    instanceId,
    positionX,
    stats: DURABLE_STATS,
  })
}

function createEnemy(
  instanceId: string,
  positionX: number,
  overrides: Partial<BattleCombatantSetup> = {},
): BattleCombatantSetup {
  return createCombatantSetup({
    instanceId,
    positionX,
    stats: DURABLE_STATS,
    teamId: 'enemy',
    ...overrides,
  })
}

const SCENARIOS = [
  {
    focusSkillId: 'gale_arrow',
    name: 'isolated boss',
    setup: createBattleSetup(
      [createFocus('gale_arrow', 'A', 30)],
      [createEnemy('boss', 65)],
    ),
  },
  {
    focusSkillId: 'expose_thrust',
    name: 'melee single target at contact range',
    setup: createBattleSetup(
      [createFocus('expose_thrust', 'B', 48)],
      [createEnemy('duelist', 52)],
    ),
  },
  {
    focusSkillId: 'arc_cannon',
    name: 'two clustered enemies',
    setup: createBattleSetup(
      [createFocus('arc_cannon', 'A', 30)],
      [
        createEnemy('cluster-a', 58),
        createEnemy('cluster-b', 62),
      ],
    ),
  },
  {
    focusSkillId: 'explosive_fireball',
    name: 'three clustered enemies',
    setup: createBattleSetup(
      [createFocus('explosive_fireball', 'C', 30)],
      [
        createEnemy('cluster-a', 56),
        createEnemy('cluster-b', 60),
        createEnemy('cluster-c', 64),
      ],
    ),
  },
  {
    focusSkillId: 'whirlwind_slash',
    name: 'melee group positioning',
    setup: createBattleSetup(
      [createFocus('whirlwind_slash', 'A', 50)],
      [
        createEnemy('surround-a', 46),
        createEnemy('surround-b', 54),
        createEnemy('surround-c', 58),
      ],
    ),
  },
  {
    focusSkillId: 'poison_knife',
    name: 'scattered enemies',
    setup: createBattleSetup(
      [createFocus('poison_knife', 'C', 30)],
      [
        createEnemy('scattered-a', 50),
        createEnemy('scattered-b', 68),
        createEnemy('scattered-c', 86),
      ],
    ),
  },
  {
    focusSkillId: 'emergency_heal',
    name: 'enemy area damage',
    setup: createBattleSetup(
      [
        createFocus('emergency_heal', 'B', 28),
        createAlly('area-target-a', 32),
        createAlly('area-target-b', 36),
      ],
      [createEnemy('area-caster', 42, {
        activeSkillBranch: 'C',
        activeSkillId: 'explosive_fireball',
        activeSkillLevel: 8,
        stats: {
          ...DURABLE_STATS,
          attack: 1_000,
          attacksPerSecond: 1,
        },
      })],
    ),
  },
  {
    focusSkillId: 'shield_bash',
    name: 'backline dive',
    setup: createBattleSetup(
      [
        createFocus('shield_bash', 'C', 34),
        createAlly('backline', 24),
      ],
      [createEnemy('diver', 28, {
        activeSkillBranch: 'A',
        activeSkillId: 'expose_thrust',
        activeSkillLevel: 8,
      })],
    ),
  },
  {
    focusSkillId: 'tactical_mark',
    name: 'four-member focus fire',
    setup: createBattleSetup(
      [
        createFocus('tactical_mark', 'A', 30),
        createAlly('mark-ally-a', 32),
        createAlly('mark-ally-b', 34),
        createAlly('mark-ally-c', 36),
      ],
      [createEnemy('marked-target', 62)],
    ),
  },
  {
    focusSkillId: 'abnormal_resonance',
    name: 'status detonation area',
    setup: createBattleSetup(
      [createFocus('abnormal_resonance', 'A', 30)],
      [
        createEnemy('resonance-a', 58),
        createEnemy('resonance-b', 62),
      ],
    ),
  },
] as const satisfies readonly BalanceScenario[]

function runScenario(
  scenario: BalanceScenario,
): {
  readonly events: readonly BattleEvent[]
  readonly snapshot: ReturnType<BattleRunner['getSnapshot']>
} {
  const runner = new BattleRunner(
    scenario.setup,
    BATTLE_CONFIG,
  )
  const events: BattleEvent[] = []
  const stepCount = Math.ceil(
    20 / BATTLE_CONFIG.fixedStepSeconds,
  )

  for (let step = 0; step < stepCount; step += 1) {
    events.push(
      ...runner.advance(BATTLE_CONFIG.fixedStepSeconds),
    )
  }

  return {
    events,
    snapshot: runner.getSnapshot(),
  }
}

test('documented balance scenarios stay deterministic and exercise every public skill', () => {
  assert.equal(SCENARIOS.length, ACTIVE_SKILLS.length)
  assert.deepEqual(
    new Set(SCENARIOS.map(({ focusSkillId }) => focusSkillId)),
    new Set(ACTIVE_SKILLS.map(({ id }) => id)),
  )

  for (const scenario of SCENARIOS) {
    const first = runScenario(scenario)
    const second = runScenario(scenario)
    const focusId = `focus-${scenario.focusSkillId}`

    assert.deepEqual(
      first,
      second,
      `${scenario.name} must be reproducible`,
    )
    assert.ok(
      first.events.some(
        (event) =>
          event.type === 'active_skill_started'
          && event.casterId === focusId,
      ),
      `${scenario.name} must exercise ${scenario.focusSkillId}`,
    )
    assert.ok(
      first.snapshot.combatants.every(
        (combatant) =>
          Number.isFinite(combatant.currentHealth)
          && Number.isFinite(combatant.positionX),
      ),
      `${scenario.name} must keep combat state finite`,
    )
  }
})

function resolveOneWhirlwind(
  level: number,
  branch: ActiveSkillBranch | null,
  passiveAbilityId: 'calm_focus' | 'skilled_hands',
): number {
  const state = createBattleState(
    createBattleSetup(
      [createCombatantSetup({
        activeSkillBranch: branch,
        activeSkillId: 'whirlwind_slash',
        activeSkillLevel: level,
        basicAttackId: 'magic_bolt',
        instanceId: 'whirlwind-user',
        passiveAbilities: [{
          id: passiveAbilityId,
          level: 1,
        }],
        positionX: 48,
        stats: DURABLE_STATS,
      })],
      [
        createEnemy('iron-tusk-a', 52),
        createEnemy('iron-tusk-b', 56),
      ],
    ),
    BATTLE_CONFIG,
  )
  const caster = state.combatants.find(
    ({ instanceId }) => instanceId === 'whirlwind-user',
  )
  const target = state.combatants.find(
    ({ instanceId }) => instanceId === 'iron-tusk-a',
  )
  assert.ok(caster)
  assert.ok(target)
  const resolved = resolveCompletedActiveSkills(
    state.combatants.map((combatant) =>
      combatant.instanceId === caster.instanceId
        ? {
            ...combatant,
            currentAction: {
              type: 'active_skill',
              skillId: combatant.activeSkillId,
              targetId: target.instanceId,
              remainingSeconds: 0,
            },
          }
        : combatant
    ),
    [],
    state.nextEffectSequence,
    BATTLE_CONFIG,
    state.encounterId,
    0,
  )

  return resolved.combatants
    .filter(({ teamId }) => teamId === 'enemy')
    .reduce(
      (total, combatant) =>
        total + (combatant.stats.health - combatant.currentHealth),
      0,
    )
}

test('same-stat level 8 healing-route whirlwind deals more cast damage than level 1 despite the compared level 1 passives', () => {
  const level1Damage = resolveOneWhirlwind(
    1,
    null,
    'skilled_hands',
  )
  const level8Damage = resolveOneWhirlwind(
    8,
    'B',
    'calm_focus',
  )

  assert.ok(level8Damage > level1Damage)
})
