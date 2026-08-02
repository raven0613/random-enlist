import type {
  LegacyLevelContentConfig,
} from '../../../service/levels/legacy/legacyLevelTypes.ts'
import {
  ROUND_LEVEL_V1_ENCOUNTERS,
} from './roundLevelV1Encounters.ts'
import {
  ROUND_LEVEL_V1_ROUTES,
} from './roundLevelV1Routes.ts'
import {
  ROUND_LEVEL_V1_DIFFICULTIES,
  ROUND_LEVEL_V1_EXPEDITION_ABILITIES,
  ROUND_LEVEL_V1_RULES,
} from './roundLevelV1Rules.ts'
import {
  ROUND_LEVEL_V1_FINAL_MISSION,
  ROUND_LEVEL_V1_STAGES,
} from './roundLevelV1Stages.ts'

export const ROUND_LEVEL_V1_CONTENT = {
  rules: ROUND_LEVEL_V1_RULES,
  difficultyModels: ROUND_LEVEL_V1_DIFFICULTIES,
  expeditionAbilities: ROUND_LEVEL_V1_EXPEDITION_ABILITIES,
  routeTemplates: ROUND_LEVEL_V1_ROUTES,
  encounterTemplates: ROUND_LEVEL_V1_ENCOUNTERS,
  stageBlueprints: ROUND_LEVEL_V1_STAGES,
  finalMission: ROUND_LEVEL_V1_FINAL_MISSION,
} as const satisfies LegacyLevelContentConfig
