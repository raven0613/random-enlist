import type {
  LevelContentConfig,
} from '../../service/levels/levelTypes.ts'
import type {
  VersionedLevelContentConfig,
} from '../../service/levels/legacy/legacyLevelTypes.ts'
import {
  DEFAULT_FINAL_MISSION,
  LEVEL_STAGE_BLUEPRINTS,
} from './levelBlueprints.ts'
import {
  LEVEL_ENCOUNTER_TEMPLATES,
} from './levelEncounters.ts'
import {
  EXPEDITION_ABILITIES,
  LEVEL_DIFFICULTY_MODELS,
  LEVEL_RULES,
} from './levelRules.ts'
import {
  LEVEL_ROUTE_TEMPLATES,
} from './levelRoutes.ts'
import {
  LEVEL_CHALLENGE_SOLUTIONS,
} from './challengeSolutions.ts'
import {
  EXPEDITION_REWARDS,
} from './expeditionRewards.ts'
import {
  ROUND_LEVEL_V1_CONTENT,
} from './legacy/roundLevelV1Content.ts'

export const LEVEL_CONTENT = {
  rules: LEVEL_RULES,
  expeditionRewards: EXPEDITION_REWARDS,
  difficultyModels: LEVEL_DIFFICULTY_MODELS,
  expeditionAbilities: EXPEDITION_ABILITIES,
  challengeSolutions: LEVEL_CHALLENGE_SOLUTIONS,
  routeTemplates: LEVEL_ROUTE_TEMPLATES,
  encounterTemplates: LEVEL_ENCOUNTER_TEMPLATES,
  stageBlueprints: LEVEL_STAGE_BLUEPRINTS,
  finalMission: DEFAULT_FINAL_MISSION,
} as const satisfies LevelContentConfig

export const LEVEL_CONTENT_VERSIONS:
Readonly<Record<string, VersionedLevelContentConfig>> = {
  [ROUND_LEVEL_V1_CONTENT.rules.rulesVersion]:
    ROUND_LEVEL_V1_CONTENT,
  [LEVEL_CONTENT.rules.rulesVersion]: LEVEL_CONTENT,
}
