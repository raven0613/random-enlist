import assert from 'node:assert/strict'
import {
  CHAMPION_CONFIG,
} from '../../src/configs/champion/championConfig.ts'
import type {
  ActiveSkillBranch,
  ActiveSkillId,
} from '../../src/configs/combat/activeSkills.ts'
import {
  BATTLE_CONFIG,
} from '../../src/configs/combat/battleConfig.ts'
import {
  FORMATION_CONFIG,
} from '../../src/configs/combat/formationConfig.ts'
import {
  MONSTERS,
} from '../../src/configs/combat/monsters.ts'
import {
  LEVEL_CONTENT,
} from '../../src/configs/levels/levelContent.ts'
import type {
  RosterCharacter,
} from '../../src/service/character/characterTypes.ts'
import {
  createDefaultChampionSnapshot,
} from '../../src/service/champion/championBattle.ts'
import {
  createBattleSetup,
} from '../../src/service/combat/battle/createBattleSetup.ts'
import type {
  BattleCombatantSetup,
  BattleSetup,
} from '../../src/service/combat/battle/combatTypes.ts'
import {
  assignFormationMember,
  createEmptyFormation,
} from '../../src/service/combat/formation/formationOperations.ts'
import type {
  FormationData,
} from '../../src/service/combat/formation/formationTypes.ts'
import {
  applyExpeditionAbilities,
} from '../../src/service/levels/applyExpeditionAbilities.ts'
import {
  createDefenseEnemyCountVariant,
} from '../../src/service/levels/balance/defenseEnemyCountVariant.ts'
import {
  generateRoundLevelMap,
} from '../../src/service/levels/generateRoundLevelMap.ts'
import type {
  GeneratedCombatNode,
  GeneratedStage,
  LevelDifficulty,
} from '../../src/service/levels/levelTypes.ts'

const BASELINE_ACTIVE_SKILL_LEVEL = 5
const BASELINE_PASSIVE_LEVEL = 3
const EXPEDITION_ABILITY_IDS = [
  'relentless_assault',
  'reinforced_armor',
  'field_rations',
] as const

export const BRANCHES = ['A', 'B', 'C'] as const
export const ENEMY_COUNT_TARGETS = [8, 10, 12, 14] as const

export interface ScenarioDefinition {
  readonly stageId: string
  readonly nodeId: string
  readonly role: 'illumination' | 'contrast'
}

export interface SkillDefinition {
  readonly focusMemberId: string
  readonly scenarios: readonly ScenarioDefinition[]
  readonly skillId: ActiveSkillId
}

export const SKILL_DEFINITIONS = [
  {
    skillId: 'gale_arrow', focusMemberId: 'default-ranger',
    scenarios: [
      { stageId: 'goblin_graveyard', nodeId: 'inner-line', role: 'illumination' },
      { stageId: 'stormwatch_fortress', nodeId: 'deep-line', role: 'illumination' },
      { stageId: 'whisper_mine', nodeId: 'crossroad', role: 'contrast' },
    ],
  },
  {
    skillId: 'poison_knife', focusMemberId: 'default-assassin',
    scenarios: [
      { stageId: 'whisper_mine', nodeId: 'crossroad', role: 'illumination' },
      { stageId: 'bloodmoon_chapel', nodeId: 'deep-line', role: 'illumination' },
      { stageId: 'goblin_graveyard', nodeId: 'inner-line', role: 'contrast' },
    ],
  },
  {
    skillId: 'emergency_heal', focusMemberId: 'default-support',
    scenarios: [
      { stageId: 'ironfang_pass', nodeId: 'crossroad', role: 'illumination' },
      { stageId: 'ember_ruins', nodeId: 'crossroad', role: 'illumination' },
      { stageId: 'goblin_graveyard', nodeId: 'inner-line', role: 'contrast' },
    ],
  },
  {
    skillId: 'arc_cannon', focusMemberId: 'default-ranger',
    scenarios: [
      { stageId: 'goblin_graveyard', nodeId: 'inner-line', role: 'illumination' },
      { stageId: 'stormwatch_fortress', nodeId: 'deep-line', role: 'illumination' },
      { stageId: 'whisper_mine', nodeId: 'crossroad', role: 'contrast' },
    ],
  },
  {
    skillId: 'shield_bash', focusMemberId: 'default-vanguard',
    scenarios: [
      { stageId: 'ironfang_pass', nodeId: 'crossroad', role: 'illumination' },
      { stageId: 'void_garden', nodeId: 'deep-line', role: 'illumination' },
      { stageId: 'stormwatch_fortress', nodeId: 'deep-line', role: 'contrast' },
    ],
  },
  {
    skillId: 'explosive_fireball', focusMemberId: 'default-ranger',
    scenarios: [
      { stageId: 'goblin_graveyard', nodeId: 'inner-line', role: 'illumination' },
      { stageId: 'moss_marsh', nodeId: 'inner-line', role: 'illumination' },
      { stageId: 'whisper_mine', nodeId: 'crossroad', role: 'contrast' },
    ],
  },
  {
    skillId: 'expose_thrust', focusMemberId: 'default-duelist',
    scenarios: [
      { stageId: 'skeleton_forest', nodeId: 'inner-line', role: 'illumination' },
      { stageId: 'whisper_mine', nodeId: 'crossroad', role: 'illumination' },
      { stageId: 'goblin_graveyard', nodeId: 'inner-line', role: 'contrast' },
    ],
  },
  {
    skillId: 'whirlwind_slash', focusMemberId: 'default-duelist',
    scenarios: [
      { stageId: 'goblin_graveyard', nodeId: 'inner-line', role: 'illumination' },
      { stageId: 'moss_marsh', nodeId: 'inner-line', role: 'illumination' },
      { stageId: 'stormwatch_fortress', nodeId: 'deep-line', role: 'contrast' },
    ],
  },
  {
    skillId: 'tactical_mark', focusMemberId: 'default-ranger',
    scenarios: [
      { stageId: 'skeleton_forest', nodeId: 'inner-line', role: 'illumination' },
      { stageId: 'bloodmoon_chapel', nodeId: 'deep-line', role: 'illumination' },
      { stageId: 'goblin_graveyard', nodeId: 'inner-line', role: 'contrast' },
    ],
  },
  {
    skillId: 'abnormal_resonance', focusMemberId: 'default-ranger',
    scenarios: [
      { stageId: 'bloodmoon_chapel', nodeId: 'deep-line', role: 'illumination' },
      { stageId: 'void_garden', nodeId: 'deep-line', role: 'illumination' },
      { stageId: 'skeleton_forest', nodeId: 'inner-line', role: 'contrast' },
    ],
  },
] as const satisfies readonly SkillDefinition[]

const BASELINE_BRANCHES: Readonly<Record<string, ActiveSkillBranch>> = {
  shield_bash: 'B',
  expose_thrust: 'B',
  poison_knife: 'A',
  gale_arrow: 'B',
  emergency_heal: 'B',
}

function createFormation(): FormationData {
  const snapshot = createDefaultChampionSnapshot(CHAMPION_CONFIG)
  let formation = createEmptyFormation({
    config: FORMATION_CONFIG,
    formationId: 'skill-stage-analysis',
    formationName: '技能關卡體感分析',
  })

  for (const member of snapshot.members) {
    const result = assignFormationMember({
      characterId: member.id,
      config: FORMATION_CONFIG,
      formation,
      positionX: member.formationPositionX,
    })
    assert.equal(result.ok, true)
    if (!result.ok) throw new Error(result.reason)
    formation = result.formation
  }

  return formation
}

function createRoster(
  definition: SkillDefinition,
  level: number,
  branch: ActiveSkillBranch | null,
  baselineActiveSkillLevel: number,
): readonly RosterCharacter[] {
  return createDefaultChampionSnapshot(CHAMPION_CONFIG).members.map(
    (member) => {
      const isFocus = member.id === definition.focusMemberId
      const activeSkillId = isFocus
        ? definition.skillId
        : member.activeSkillId
      const activeSkillLevel = isFocus
        ? level
        : baselineActiveSkillLevel
      const activeSkillBranch = isFocus
        ? branch
        : BASELINE_BRANCHES[activeSkillId]

      return {
        id: member.id,
        name: member.name,
        portraitId: member.portraitId,
        professionId: member.professionId,
        rarity: member.rarity,
        stats: { ...member.stats },
        basicAttackId: member.basicAttackId,
        activeSkillId,
        activeSkillProgress: {
          level: activeSkillLevel,
          experience: 0,
          branch: activeSkillLevel >= 5
            ? activeSkillBranch ?? 'A'
            : null,
        },
        passiveAbilityId: member.passiveAbilityId,
        passiveAbilityProgress: {
          level: BASELINE_PASSIVE_LEVEL,
          experience: 0,
        },
        lifetimeFusionExperienceReceived: 0,
        status: 'fighting' as const,
        recruitedAtRoundSeconds: 0,
        idleSinceRoundSeconds: null,
      }
    },
  )
}

export function collectStages(): ReadonlyMap<string, GeneratedStage> {
  const front = generateRoundLevelMap({
    content: LEVEL_CONTENT,
    monsters: MONSTERS,
    randomSource: () => 0,
  })
  const tail = generateRoundLevelMap({
    content: LEVEL_CONTENT,
    monsters: MONSTERS,
    randomSource: () => 1 - Number.EPSILON,
  })
  const stages = [
    ...front.sideStages,
    front.finalStage,
    ...tail.sideStages,
    tail.finalStage,
  ]

  return new Map(stages.map((stage) => [stage.blueprintId, stage]))
}

function getCombatNode(
  stage: GeneratedStage,
  nodeId: string,
): GeneratedCombatNode {
  const node = stage.nodes.find(({ id }) => id === nodeId)

  if (
    !node
    || (node.type !== 'combat'
      && node.type !== 'elite'
      && node.type !== 'boss')
  ) {
    throw new Error(`Stage ${stage.blueprintId} has no combat node ${nodeId}`)
  }

  return node
}

function getThreatDepth(stage: GeneratedStage, nodeId: string): number {
  const route = LEVEL_CONTENT.routeTemplates.find(
    ({ id }) => id === stage.routeTemplateId,
  )
  const node = route?.nodes.find(({ id }) => id === nodeId)

  if (!node || !('threatDepth' in node)) {
    throw new Error(`Stage ${stage.blueprintId} node ${nodeId} has no threat depth`)
  }

  return node.threatDepth
}

function createProxyMook({
  addedEnemyIndex,
  attackRatio,
  difficulty,
  healthRatio,
  threatDepth,
  waveId,
}: {
  readonly addedEnemyIndex: number
  readonly attackRatio: number
  readonly difficulty: LevelDifficulty
  readonly healthRatio: number
  readonly threatDepth: number
  readonly waveId: string
}): BattleCombatantSetup {
  const monster = MONSTERS.find(({ id }) => id === 'moss_slime')
  assert.ok(monster)
  const profile = LEVEL_CONTENT.difficultyModels[difficulty]
    .growthProfiles.mook
  const positionMinimum =
    BATTLE_CONFIG.defenseReinforcementMinimumX
    + monster.unitWidth / 2
  const positionMaximum =
    BATTLE_CONFIG.defenseReinforcementMaximumX
    - monster.unitWidth / 2

  return {
    instanceId: `${waveId}:pressure-mook-${addedEnemyIndex + 1}`,
    sourceId: monster.id,
    displayName: monster.displayName,
    portraitId: null,
    rarity: null,
    teamId: 'enemy',
    side: 'right',
    positionX: positionMinimum + (
      positionMaximum - positionMinimum
    ) * ((addedEnemyIndex % 5) / 4),
    unitWidth: monster.unitWidth,
    stats: {
      health: monster.stats.health
        * profile.baseStatMultipliers.health
        * healthRatio,
      attack: monster.stats.attack * (
        profile.baseStatMultipliers.attack
        + profile.depthStatMultipliers.attack * threatDepth
      ) * attackRatio,
      defense: monster.stats.defense
        * profile.baseStatMultipliers.defense,
      attacksPerSecond: monster.stats.attacksPerSecond,
      movementSpeed: monster.stats.movementSpeed,
    },
    basicAttackId: monster.basicAttackId,
    activeSkillId: monster.activeSkillId,
    activeSkillLevel:
      LEVEL_CONTENT.difficultyModels[difficulty].ordinarySkillLevel,
    activeSkillBranch: monster.activeSkillBranch,
    passiveAbilities: monster.passiveAbilities,
    defenseProfile: monster.defenseProfile,
  }
}

export function createAnalysisSetup({
  allocation,
  baselineActiveSkillLevel = BASELINE_ACTIVE_SKILL_LEVEL,
  branch,
  definition,
  level,
  pressureEnemyAttackRatio = 1,
  pressureEnemyHealthRatio = 1,
  scenario,
  stages,
}: {
  readonly allocation: 'authored' | number
  readonly baselineActiveSkillLevel?: number
  readonly branch: ActiveSkillBranch | null
  readonly definition: SkillDefinition
  readonly level: number
  readonly pressureEnemyAttackRatio?: number
  readonly pressureEnemyHealthRatio?: number
  readonly scenario: ScenarioDefinition
  readonly stages: ReadonlyMap<string, GeneratedStage>
}): BattleSetup {
  for (const [label, ratio] of [
    ['attack', pressureEnemyAttackRatio],
    ['health', pressureEnemyHealthRatio],
  ] as const) {
    if (!Number.isFinite(ratio) || ratio <= 0) {
      throw new Error(`Pressure enemy ${label} ratio must be positive: ${ratio}`)
    }
  }

  const stage = stages.get(scenario.stageId)
  if (!stage) throw new Error(`Missing stage ${scenario.stageId}`)
  const node = getCombatNode(stage, scenario.nodeId)
  const baseSetup = applyExpeditionAbilities({
    abilities: LEVEL_CONTENT.expeditionAbilities,
    abilityIds: EXPEDITION_ABILITY_IDS,
    setup: createBattleSetup({
      battleConfig: BATTLE_CONFIG,
      encounter: node.encounter,
      formation: createFormation(),
      monsters: MONSTERS,
      roster: createRoster(
        definition,
        level,
        branch,
        baselineActiveSkillLevel,
      ),
    }),
  })

  if (allocation === 'authored') return baseSetup

  return createDefenseEnemyCountVariant({
    setup: baseSetup,
    targetEnemyCount: allocation,
    createAddedEnemy: ({ addedEnemyIndex, wave }) =>
      createProxyMook({
        addedEnemyIndex,
        attackRatio: pressureEnemyAttackRatio,
        difficulty: stage.difficulty,
        healthRatio: pressureEnemyHealthRatio,
        threatDepth: getThreatDepth(stage, scenario.nodeId),
        waveId: wave.id,
      }),
  })
}
