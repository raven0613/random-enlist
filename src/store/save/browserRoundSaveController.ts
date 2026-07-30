import {
  CHAMPION_CONFIG,
  CHAMPION_CONFIG_VERSIONS,
} from '../../configs/champion/championConfig.ts'
import {
  CHARACTER_GENERATION_CONFIG,
} from '../../configs/character/characterGenerationConfig.ts'
import {
  BATTLE_CONFIG,
} from '../../configs/combat/battleConfig.ts'
import {
  FORMATION_CONFIG,
} from '../../configs/combat/formationConfig.ts'
import {
  MONSTERS,
} from '../../configs/combat/monsters.ts'
import {
  FUSION_CONFIG,
} from '../../configs/fusion/fusionConfig.ts'
import {
  LEVEL_CONTENT,
  LEVEL_CONTENT_VERSIONS,
} from '../../configs/levels/levelContent.ts'
import {
  RECRUITMENT_CONFIG,
} from '../../configs/recruitment/recruitmentConfig.ts'
import {
  SAVE_CONFIG,
} from '../../configs/save/saveConfig.ts'
import {
  createDefaultChampionSnapshot,
} from '../../service/champion/championBattle.ts'
import {
  IndexedDbSaveStorage,
} from '../../service/save/storage/indexedDbSaveStorage.ts'
import {
  createInitialRoundState,
} from '../createInitialRoundState.ts'
import {
  useRoundStore,
} from '../useRoundStore.ts'
import {
  RoundSaveController,
} from './RoundSaveController.ts'
import {
  createRoundSaveData,
} from './roundSaveData.ts'

export const browserRoundSaveController =
  new RoundSaveController({
    cancelScheduled: (handle) => {
      globalThis.clearTimeout(
        handle as ReturnType<typeof globalThis.setTimeout>,
      )
    },
    createFreshSaveData: () => {
      const initialRoundState = createInitialRoundState({
        formationConfig: FORMATION_CONFIG,
        levelContent: LEVEL_CONTENT,
        monsters: MONSTERS,
        randomSource: Math.random,
        recruitmentConfig: RECRUITMENT_CONFIG,
        roundSequence: 0,
      })

      return {
        champion: createDefaultChampionSnapshot(
          CHAMPION_CONFIG,
        ),
        currentRound: createRoundSaveData(
          initialRoundState,
        ),
      }
    },
    gameVersion: SAVE_CONFIG.gameVersion,
    now: () => Date.now(),
    saveIdFactory: () => globalThis.crypto.randomUUID(),
    schedule: (callback) =>
      globalThis.setTimeout(
        callback,
        SAVE_CONFIG.autosaveDelayMilliseconds,
      ),
    storage: new IndexedDbSaveStorage(),
    store: useRoundStore,
    validationDependencies: {
      characterGenerationConfig: CHARACTER_GENERATION_CONFIG,
      battleConfig: BATTLE_CONFIG,
      championConfig: CHAMPION_CONFIG,
      championConfigVersions: CHAMPION_CONFIG_VERSIONS,
      formationConfig: FORMATION_CONFIG,
      fusionConfig: FUSION_CONFIG,
      levelContent: LEVEL_CONTENT,
      levelContentVersions: LEVEL_CONTENT_VERSIONS,
      monsters: MONSTERS,
      recruitmentConfig: RECRUITMENT_CONFIG,
    },
  })

if (typeof globalThis.window !== 'undefined') {
  globalThis.window.addEventListener('pagehide', () => {
    void browserRoundSaveController.flush()
  })
}
