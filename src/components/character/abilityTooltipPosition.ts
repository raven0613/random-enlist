const TOOLTIP_GAP_PIXELS = 8
const VIEWPORT_PADDING_PIXELS = 8

interface AbilityTooltipBounds {
  readonly bottom: number
  readonly height: number
  readonly left: number
  readonly right: number
  readonly top: number
  readonly width: number
}

interface AbilityTooltipPositionInput {
  readonly tooltipHeight: number
  readonly tooltipWidth: number
  readonly triggerBounds: AbilityTooltipBounds
  readonly viewportHeight: number
  readonly viewportWidth: number
}

export interface AbilityTooltipPosition {
  readonly left: number
  readonly placement: 'above' | 'below'
  readonly top: number
}

function clamp(
  value: number,
  minimum: number,
  maximum: number,
): number {
  return Math.min(
    Math.max(minimum, maximum),
    Math.max(minimum, value),
  )
}

export function getAbilityTooltipPosition({
  tooltipHeight,
  tooltipWidth,
  triggerBounds,
  viewportHeight,
  viewportWidth,
}: AbilityTooltipPositionInput): AbilityTooltipPosition {
  const horizontalCenter =
    triggerBounds.left + triggerBounds.width / 2
  const left = clamp(
    horizontalCenter - tooltipWidth / 2,
    VIEWPORT_PADDING_PIXELS,
    viewportWidth
      - VIEWPORT_PADDING_PIXELS
      - tooltipWidth,
  )
  const availableAbove =
    triggerBounds.top
    - VIEWPORT_PADDING_PIXELS
    - TOOLTIP_GAP_PIXELS
  const availableBelow =
    viewportHeight
    - VIEWPORT_PADDING_PIXELS
    - triggerBounds.bottom
    - TOOLTIP_GAP_PIXELS
  const placement =
    tooltipHeight <= availableAbove
    || availableAbove >= availableBelow
      ? 'above'
      : 'below'
  const preferredTop =
    placement === 'above'
      ? triggerBounds.top
        - TOOLTIP_GAP_PIXELS
        - tooltipHeight
      : triggerBounds.bottom + TOOLTIP_GAP_PIXELS
  const top = clamp(
    preferredTop,
    VIEWPORT_PADDING_PIXELS,
    viewportHeight
      - VIEWPORT_PADDING_PIXELS
      - tooltipHeight,
  )

  return {
    left,
    placement,
    top,
  }
}
