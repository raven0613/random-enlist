import type {
  LevelEncounterTemplate,
} from '../../service/levels/levelTypes.ts'
import {
  FINAL_STAGE_ENCOUNTERS,
} from './encounters/finalStageEncounters.ts'
import {
  HIGH_STAGE_ENCOUNTERS,
} from './encounters/highStageEncounters.ts'
import {
  LOW_STAGE_ENCOUNTERS,
} from './encounters/lowStageEncounters.ts'
import {
  MEDIUM_STAGE_ENCOUNTERS,
} from './encounters/mediumStageEncounters.ts'

export const LEVEL_ENCOUNTER_TEMPLATES = [
  ...LOW_STAGE_ENCOUNTERS,
  ...MEDIUM_STAGE_ENCOUNTERS,
  ...HIGH_STAGE_ENCOUNTERS,
  ...FINAL_STAGE_ENCOUNTERS,
] as const satisfies readonly LevelEncounterTemplate[]
