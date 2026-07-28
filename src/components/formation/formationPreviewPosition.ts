import type {
  FormationConfig,
} from '../../configs/combat/formationConfig.ts'

interface GetFormationPreviewPositionXInput {
  readonly clientX: number
  readonly config: FormationConfig
  readonly trackLeft: number
  readonly trackWidth: number
}

export function clampFormationPreviewPositionX(
  positionX: number,
  config: FormationConfig,
): number {
  return Math.min(
    config.maximumPositionX,
    Math.max(config.minimumPositionX, positionX),
  )
}

export function getFormationPreviewPositionX({
  clientX,
  config,
  trackLeft,
  trackWidth,
}: GetFormationPreviewPositionXInput): number | null {
  if (
    !Number.isFinite(clientX)
    || !Number.isFinite(trackLeft)
    || !Number.isFinite(trackWidth)
    || trackWidth <= 0
  ) {
    return null
  }

  return clampFormationPreviewPositionX(
    (clientX - trackLeft) / trackWidth,
    config,
  )
}
