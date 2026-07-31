import {
  TARGET_LOCK_STRATEGIES,
  TARGET_PRIORITIES,
} from '../targeting.ts'
import type {
  ActiveSkillDefinition,
  ActiveSkillFixedUpgrades,
} from './activeSkillTypes.ts'
import {
  ACTIVE_SKILL_BRANCH_DEFINITIONS,
} from './activeSkillBranchDefinitions.ts'
import {
  EMERGENCY_HEAL_DEFINITION,
} from './supportSkillDefinitions.ts'
import {
  SHIELD_BASH_DEFINITION,
} from './shieldBashDefinition.ts'
import {
  EXPOSE_THRUST_DEFINITION,
} from './exposeThrustDefinition.ts'
import {
  WHIRLWIND_SLASH_DEFINITION,
} from './whirlwindSlashDefinition.ts'
import {
  ARC_CANNON_DEFINITION,
} from './arcCannonDefinition.ts'
import {
  EXPLOSIVE_FIREBALL_DEFINITION,
} from './explosiveFireballDefinition.ts'
import {
  GALE_ARROW_DEFINITION,
} from './galeArrowDefinition.ts'
import {
  POISON_KNIFE_DEFINITION,
} from './poisonKnifeDefinition.ts'
import {
  TACTICAL_MARK_DEFINITION,
} from './tacticalMarkDefinition.ts'
import {
  ABNORMAL_RESONANCE_DEFINITION,
} from './abnormalResonanceDefinition.ts'

const EMPTY_FIXED_UPGRADES = {
  level2: {},
  level3: {},
  level4: {},
} as const satisfies ActiveSkillFixedUpgrades

export const ACTIVE_SKILLS = [
  ARC_CANNON_DEFINITION,
  EMERGENCY_HEAL_DEFINITION,
  SHIELD_BASH_DEFINITION,
  EXPOSE_THRUST_DEFINITION,
  WHIRLWIND_SLASH_DEFINITION,
  GALE_ARROW_DEFINITION,
  POISON_KNIFE_DEFINITION,
  EXPLOSIVE_FIREBALL_DEFINITION,
  TACTICAL_MARK_DEFINITION,
  ABNORMAL_RESONANCE_DEFINITION,
] as const satisfies readonly ActiveSkillDefinition[]

const RALLYING_CALL_DEFINITION = {
  id: 'rallying_call',
  displayName: '集結號令',
  iconId: 'rallying_call',
  base: {
    cooldownSeconds: 12,
    castSeconds: 0.4,
    targeting: {
      castRangeRatio: 1,
      priority: TARGET_PRIORITIES.self,
      lockStrategy: TARGET_LOCK_STRATEGIES.perAction,
    },
    controlAccumulation: {
      stun: 'continue',
      sleep: 'continue',
    },
    delivery: {
      type: 'instant',
    },
    effects: [{
      effectId: 'team_attack_buff',
      trigger: 'cast_complete',
      target: {
        type: 'all_allies',
      },
      type: 'apply_status',
      status: {
        statusId: 'rally_attack',
        tags: ['buff'],
        durationSeconds: 5,
        maximumStacks: 1,
        stackingGroup: 'rally_attack',
        stackingScope: 'per_source_target',
        stackingPolicy: 'independent',
        sourceDeathPolicy: 'persist',
        payload: {
          type: 'attribute_modifier',
          attribute: 'attack',
          layer: 'base_attack',
          operation: 'additive',
          ratio: 0.15,
        },
      },
    }],
  },
  fixedUpgrades: EMPTY_FIXED_UPGRADES,
  branches: ACTIVE_SKILL_BRANCH_DEFINITIONS.rallying_call,
} as const satisfies ActiveSkillDefinition

export const ACTIVE_SKILL_DEFINITIONS = [
  ...ACTIVE_SKILLS,
  RALLYING_CALL_DEFINITION,
] as const satisfies readonly ActiveSkillDefinition[]

export type ActiveSkillConfig =
  (typeof ACTIVE_SKILL_DEFINITIONS)[number]
export type ActiveSkillId = ActiveSkillConfig['id']
