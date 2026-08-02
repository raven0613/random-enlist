import type {
  LevelContentConfig,
} from '../../levels/levelTypes.ts'
import type {
  VersionedLevelContentConfig,
} from '../../levels/legacy/legacyLevelTypes.ts'

export interface LevelContentCompatibilitySource {
  readonly levelContent: LevelContentConfig
  readonly levelContentVersions:
    Readonly<Record<string, VersionedLevelContentConfig>>
}

export function getLevelContentForSave(
  rulesVersion: unknown,
  source: LevelContentCompatibilitySource,
): VersionedLevelContentConfig {
  return typeof rulesVersion === 'string'
    ? source.levelContentVersions[rulesVersion]
      ?? source.levelContent
    : source.levelContent
}
