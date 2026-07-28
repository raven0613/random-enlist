import type {
  CombatTextAnimationConfig,
} from '../../../configs/combat/combatFeedback.ts'

export interface CombatTextAnimationSample {
  readonly alpha: number
  readonly finished: boolean
  readonly offsetX: number
  readonly offsetY: number
  readonly scale: number
}

function clampRatio(value: number): number {
  return Math.min(1, Math.max(0, value))
}

function lerp(
  start: number,
  end: number,
  ratio: number,
): number {
  return start + (end - start) * ratio
}

function easeOutCubic(ratio: number): number {
  return 1 - (1 - ratio) ** 3
}

export function sampleCombatTextAnimation(
  config: CombatTextAnimationConfig,
  elapsedSeconds: number,
  horizontalDirection: -1 | 1,
  peakScaleMultiplier = 1,
): CombatTextAnimationSample {
  const time = Math.max(0, elapsedSeconds)
  const impactPeakScale =
    config.impactPeakScale * peakScaleMultiplier
  let scale: number

  if (time <= config.impactSeconds) {
    const ratio = easeOutCubic(
      clampRatio(time / config.impactSeconds),
    )
    scale = lerp(
      config.startScale,
      impactPeakScale,
      ratio,
    )
  } else if (time <= config.settleEndSeconds) {
    const ratio = clampRatio(
      (time - config.impactSeconds)
      / (config.settleEndSeconds - config.impactSeconds),
    )
    scale = lerp(
      impactPeakScale,
      config.settleScale,
      ratio,
    )
  } else {
    scale = config.settleScale
  }

  const lifetimeRatio = clampRatio(
    time / config.totalSeconds,
  )
  const fadeRatio = time <= config.settleEndSeconds
    ? 0
    : clampRatio(
        (time - config.settleEndSeconds)
        / (config.totalSeconds - config.settleEndSeconds),
      )

  return {
    alpha: lerp(
      config.startAlpha,
      config.endAlpha,
      fadeRatio,
    ),
    finished: time >= config.totalSeconds,
    offsetX:
      horizontalDirection
      * config.horizontalImpulsePixels
      * easeOutCubic(lifetimeRatio),
    offsetY:
      -config.risePixels * easeOutCubic(lifetimeRatio),
    scale,
  }
}
