import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CHAMPION_CONFIG,
} from '../../../src/configs/champion/championConfig.ts'
import {
  BATTLE_CONFIG,
} from '../../../src/configs/combat/battleConfig.ts'
import {
  FORMATION_CONFIG,
} from '../../../src/configs/combat/formationConfig.ts'
import {
  MONSTERS,
} from '../../../src/configs/combat/monsters.ts'
import {
  FUSION_CONFIG,
} from '../../../src/configs/fusion/fusionConfig.ts'
import {
  LEVEL_CONTENT,
} from '../../../src/configs/levels/levelContent.ts'
import type {
  RosterCharacter,
} from '../../../src/service/character/characterTypes.ts'
import {
  createDefaultChampionSnapshot,
} from '../../../src/service/champion/championBattle.ts'
import {
  BattleRunner,
} from '../../../src/service/combat/battle/BattleRunner.ts'
import {
  createBattleSetup,
} from '../../../src/service/combat/battle/createBattleSetup.ts'
import type {
  BattleSetup,
} from '../../../src/service/combat/battle/combatTypes.ts'
import {
  assignFormationMember,
  createEmptyFormation,
  moveFormationMember,
} from '../../../src/service/combat/formation/formationOperations.ts'
import type {
  FormationData,
} from '../../../src/service/combat/formation/formationTypes.ts'
import {
  applyExpeditionAbilities,
} from '../../../src/service/levels/applyExpeditionAbilities.ts'
import {
  generateRoundLevelMap,
} from '../../../src/service/levels/generateRoundLevelMap.ts'
import type {
  EncounterConfig,
} from '../../../src/configs/combat/encounterTypes.ts'

const MAXIMUM_SIMULATION_STEPS = 30_000
const SIMULATION_STAT_MULTIPLIER = 3
const SIMULATION_FORMATION_USAGE_RATIO = 0.4
const SIMULATION_EXPEDITION_ABILITY_IDS = [
  'relentless_assault',
  'reinforced_armor',
  'field_rations',
  'quickened_drill',
] as const

interface EncounterSimulationCase {
  readonly encounter: EncounterConfig
  readonly label: string
}

function createSimulationRoster(): readonly RosterCharacter[] {
  return createDefaultChampionSnapshot(CHAMPION_CONFIG).members.map(
    (member) => ({
      id: `simulation:${member.id}`,
      name: member.name,
      portraitId: member.portraitId,
      professionId: member.professionId,
      rarity: member.rarity,
      stats: {
        health: member.stats.health * SIMULATION_STAT_MULTIPLIER,
        attack: member.stats.attack * SIMULATION_STAT_MULTIPLIER,
        defense: member.stats.defense * SIMULATION_STAT_MULTIPLIER,
        attacksPerSecond: member.stats.attacksPerSecond,
        movementSpeed: member.stats.movementSpeed,
      },
      basicAttackId: member.basicAttackId,
      activeSkillId: member.activeSkillId,
      activeSkillProgress: {
        level: FUSION_CONFIG.activeSkillProgression.maximumLevel,
        experience: 0,
        branch: 'A',
      },
      passiveAbilityId: member.passiveAbilityId,
      passiveAbilityProgress: {
        level: FUSION_CONFIG.passiveAbilityProgression.maximumLevel,
        experience: 0,
      },
      lifetimeFusionExperienceReceived: 0,
      status: 'fighting' as const,
      recruitedAtRoundSeconds: 0,
      idleSinceRoundSeconds: null,
    }),
  )
}

function createSimulationFormation(
  roster: readonly RosterCharacter[],
): FormationData {
  let formation = createEmptyFormation({
    config: FORMATION_CONFIG,
    formationId: 'all-stage-simulation',
    formationName: '全關卡模擬代表隊',
  })
  const championMembers = createDefaultChampionSnapshot(
    CHAMPION_CONFIG,
  ).members
  const positionRange =
    FORMATION_CONFIG.maximumPositionX
    - FORMATION_CONFIG.minimumPositionX

  for (const [index, character] of roster.entries()) {
    const assigned = assignFormationMember({
      characterId: character.id,
      config: FORMATION_CONFIG,
      formation,
    })

    assert.equal(assigned.ok, true)
    if (!assigned.ok) throw new Error(assigned.reason)
    formation = assigned.formation

    const positionRatio =
      championMembers[index]?.formationPositionX ?? 0
    const moved = moveFormationMember({
      characterId: character.id,
      config: FORMATION_CONFIG,
      formation,
      positionX:
        FORMATION_CONFIG.minimumPositionX
        + positionRange
          * SIMULATION_FORMATION_USAGE_RATIO
          * positionRatio,
    })

    assert.equal(moved.ok, true)
    if (!moved.ok) throw new Error(moved.reason)
    formation = moved.formation
  }

  return formation
}

function collectSimulationCases(): readonly EncounterSimulationCase[] {
  const variants = [
    { id: 'front', randomSource: () => 0 },
    { id: 'tail', randomSource: () => 1 - Number.EPSILON },
  ] as const
  const cases: EncounterSimulationCase[] = []
  const coveredStageIds = new Set<string>()

  for (const variant of variants) {
    const roundMap = generateRoundLevelMap({
      content: LEVEL_CONTENT,
      monsters: MONSTERS,
      randomSource: variant.randomSource,
    })

    for (const stage of [
      ...roundMap.sideStages,
      roundMap.finalStage,
    ]) {
      coveredStageIds.add(stage.blueprintId)

      for (const node of stage.nodes) {
        if (
          node.type !== 'combat'
          && node.type !== 'elite'
          && node.type !== 'boss'
        ) {
          continue
        }

        cases.push({
          encounter: node.encounter,
          label:
            `${variant.id}:${stage.blueprintId}:${node.id}`,
        })
      }
    }
  }

  const expectedStageIds = new Set([
    ...LEVEL_CONTENT.stageBlueprints.map(({ id }) => id),
    LEVEL_CONTENT.finalMission.id,
  ])

  assert.deepEqual(
    [...coveredStageIds].sort(),
    [...expectedStageIds].sort(),
  )

  return cases
}

function createSimulationSetup(
  encounter: EncounterConfig,
): BattleSetup {
  const roster = createSimulationRoster()
  const setup = createBattleSetup({
    battleConfig: BATTLE_CONFIG,
    encounter,
    formation: createSimulationFormation(roster),
    monsters: MONSTERS,
    roster,
  })

  return applyExpeditionAbilities({
    abilities: LEVEL_CONTENT.expeditionAbilities,
    abilityIds: SIMULATION_EXPEDITION_ABILITY_IDS,
    setup,
  })
}

function runEncounter(
  setup: BattleSetup,
  label: string,
) {
  const runner = new BattleRunner(setup, BATTLE_CONFIG)
  const startedWaveIds: string[] = []

  for (let step = 0; step < MAXIMUM_SIMULATION_STEPS; step += 1) {
    const events = runner.advance(BATTLE_CONFIG.fixedStepSeconds)
    startedWaveIds.push(
      ...events.flatMap((event) =>
        event.type === 'wave_started' ? [event.waveId] : []
      ),
    )
    const snapshot = runner.getSnapshot()

    assert.ok(Number.isFinite(snapshot.simulationTimeSeconds), label)
    for (const combatant of snapshot.combatants) {
      assert.ok(Number.isFinite(combatant.currentHealth), label)
      assert.ok(Number.isFinite(combatant.positionX), label)
      assert.ok(
        combatant.positionX - combatant.unitWidth / 2
          >= BATTLE_CONFIG.battlefieldMinimumX - Number.EPSILON,
        `${label}:${combatant.instanceId}:minimum`,
      )
      assert.ok(
        combatant.positionX + combatant.unitWidth / 2
          <= BATTLE_CONFIG.battlefieldMaximumX + Number.EPSILON,
        `${label}:${combatant.instanceId}:maximum`,
      )
    }

    if (snapshot.phase === 'finished') {
      assert.equal(snapshot.scenario.type, 'defense')
      if (snapshot.scenario.type !== 'defense') {
        throw new Error(`${label} did not remain a defense battle`)
      }

      return {
        outcome: snapshot.outcome,
        remainingOutpostDurability:
          snapshot.scenario.outpost.currentDurability,
        simulationTimeSeconds: snapshot.simulationTimeSeconds,
        startedWaveIds,
      }
    }
  }

  throw new Error(
    `${label} exceeded ${MAXIMUM_SIMULATION_STEPS} fixed steps; `
    + `started waves: ${startedWaveIds.join(', ')}`,
  )
}

test('every authored stage encounter variant finishes deterministically through the formal battle runner', () => {
  const cases = collectSimulationCases()

  assert.ok(cases.length > 0)
  for (const simulationCase of cases) {
    const setup = createSimulationSetup(simulationCase.encounter)
    assert.equal(setup.scenario.type, 'defense')
    if (setup.scenario.type !== 'defense') continue

    const expectedWaveIds = setup.scenario.waves.map(({ id }) => id)
    const first = runEncounter(setup, simulationCase.label)
    const second = runEncounter(setup, simulationCase.label)

    assert.deepEqual(second, first, simulationCase.label)
    assert.equal(
      first.outcome,
      'player_victory',
      JSON.stringify({ case: simulationCase.label, first }),
    )
    assert.deepEqual(
      first.startedWaveIds,
      expectedWaveIds,
      simulationCase.label,
    )
  }
})
