import type {
  CharacterGenerationConfig,
} from '../../../configs/character/characterGenerationConfig.ts'
import type {
  ChampionConfig,
} from '../../../configs/champion/championConfig.ts'
import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import type {
  FormationConfig,
} from '../../../configs/combat/formationConfig.ts'
import type {
  MonsterConfig,
} from '../../../configs/combat/monsters.ts'
import type {
  FusionConfig,
} from '../../../configs/fusion/fusionConfig.ts'
import type {
  RecruitmentConfig,
} from '../../../configs/recruitment/recruitmentConfig.ts'
import type {
  LevelContentConfig,
} from '../../levels/levelTypes.ts'
import type {
  VersionedLevelContentConfig,
} from '../../levels/legacy/legacyLevelTypes.ts'

export interface SaveValidationDependencies {
  readonly characterGenerationConfig: CharacterGenerationConfig
  readonly battleConfig: BattleConfig
  readonly championConfig: ChampionConfig
  readonly championConfigVersions:
    Readonly<Record<number, ChampionConfig>>
  readonly formationConfig: FormationConfig
  readonly fusionConfig: FusionConfig
  readonly levelContent: LevelContentConfig
  readonly levelContentVersions:
    Readonly<Record<string, VersionedLevelContentConfig>>
  readonly monsters: readonly MonsterConfig[]
  readonly recruitmentConfig: RecruitmentConfig
}
