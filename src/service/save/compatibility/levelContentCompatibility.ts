import type {
  LevelContentConfig,
} from '../../levels/levelTypes.ts'

export interface LevelContentCompatibilitySource {
  readonly levelContent: LevelContentConfig
  readonly levelContentVersions:
    Readonly<Record<string, LevelContentConfig>>
}

export function getLevelContentForSave(
  rulesVersion: unknown,
  source: LevelContentCompatibilitySource,
): LevelContentConfig {
  return typeof rulesVersion === 'string'
    ? source.levelContentVersions[rulesVersion]
      ?? source.levelContent
    : source.levelContent
}
