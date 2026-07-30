import {
  useEffect,
  useId,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from 'react'
import type {
  CSSProperties,
  ReactNode,
} from 'react'
import {
  createPortal,
} from 'react-dom'
import type {
  CharacterAbilityDetail,
} from './getCharacterAbilityDetails.ts'
import {
  INITIAL_ABILITY_TOOLTIP_STATE,
  isAbilityTooltipVisible,
  reduceAbilityTooltipState,
} from './abilityTooltipState.ts'
import {
  getAbilityTooltipPosition,
} from './abilityTooltipPosition.ts'
import {
  AbilityGrowthButton,
} from './AbilityGrowthButton.tsx'
import {
  useAbilityGrowthModal,
} from './abilityGrowthModalContext.ts'
import type {
  AbilityTooltipPosition,
} from './abilityTooltipPosition.ts'
import './CharacterAbilityTooltip.scss'

interface CharacterAbilityTooltipProps {
  readonly ability: CharacterAbilityDetail
  readonly children: ReactNode
  readonly className?: string
  readonly triggerClassName?: string
}

export function CharacterAbilityTooltip({
  ability,
  children,
  className = '',
  triggerClassName = '',
}: CharacterAbilityTooltipProps) {
  const { isAbilityGrowthModalActive } =
    useAbilityGrowthModal()
  const tooltipId = useId()
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const tooltipRef = useRef<HTMLDivElement>(null)
  const [state, dispatch] = useReducer(
    reduceAbilityTooltipState,
    INITIAL_ABILITY_TOOLTIP_STATE,
  )
  const [tooltipPosition, setTooltipPosition] =
    useState<AbilityTooltipPosition | null>(null)
  const isVisible = isAbilityTooltipVisible(state)
  const combinedClassName = [
    'character-ability-tooltip',
    className,
  ].filter(Boolean).join(' ')

  useEffect(() => {
    if (!state.isPinned) {
      return
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (isAbilityGrowthModalActive()) {
        return
      }

      if (
        event.target instanceof Node
        && (
          containerRef.current?.contains(event.target)
          || tooltipRef.current?.contains(event.target)
        )
      ) {
        return
      }

      dispatch({
        type: 'dismiss',
      })
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape'
        && !isAbilityGrowthModalActive()
      ) {
        dispatch({
          type: 'dismiss',
        })
      }
    }

    globalThis.addEventListener('pointerdown', handlePointerDown)
    globalThis.addEventListener('keydown', handleKeyDown)

    return () => {
      globalThis.removeEventListener(
        'pointerdown',
        handlePointerDown,
      )
      globalThis.removeEventListener('keydown', handleKeyDown)
    }
  }, [isAbilityGrowthModalActive, state.isPinned])

  useLayoutEffect(() => {
    if (!isVisible) {
      return
    }

    let animationFrameId: number | null = null
    const updateTooltipPosition = () => {
      const trigger = triggerRef.current
      const tooltip = tooltipRef.current

      if (!trigger || !tooltip) {
        return
      }

      const triggerBounds = trigger.getBoundingClientRect()
      const tooltipBounds = tooltip.getBoundingClientRect()

      const nextPosition = getAbilityTooltipPosition({
        tooltipHeight: tooltipBounds.height,
        tooltipWidth: tooltipBounds.width,
        triggerBounds,
        viewportHeight: globalThis.innerHeight,
        viewportWidth: globalThis.innerWidth,
      })

      setTooltipPosition((currentPosition) =>
        currentPosition?.left === nextPosition.left
        && currentPosition.top === nextPosition.top
        && currentPosition.placement === nextPosition.placement
          ? currentPosition
          : nextPosition
      )
    }
    const scheduleTooltipPositionUpdate = () => {
      if (animationFrameId !== null) {
        return
      }

      animationFrameId = globalThis.requestAnimationFrame(() => {
        animationFrameId = null
        updateTooltipPosition()
      })
    }

    updateTooltipPosition()
    globalThis.addEventListener(
      'resize',
      scheduleTooltipPositionUpdate,
    )
    document.addEventListener(
      'scroll',
      scheduleTooltipPositionUpdate,
      true,
    )

    return () => {
      if (animationFrameId !== null) {
        globalThis.cancelAnimationFrame(animationFrameId)
      }
      globalThis.removeEventListener(
        'resize',
        scheduleTooltipPositionUpdate,
      )
      document.removeEventListener(
        'scroll',
        scheduleTooltipPositionUpdate,
        true,
      )
    }
  }, [isVisible, state.isPinned])

  const tooltipStyle: CSSProperties | undefined = tooltipPosition
    ? {
        left: tooltipPosition.left,
        top: tooltipPosition.top,
      }
    : undefined
  const tooltip = isVisible && typeof document !== 'undefined'
    ? createPortal(
        <div
          className={[
            'character-ability-tooltip__content',
            tooltipPosition
              ? 'character-ability-tooltip__content--positioned'
              : '',
            state.isPinned
              ? 'character-ability-tooltip__content--interactive'
              : '',
          ].filter(Boolean).join(' ')}
          data-placement={tooltipPosition?.placement}
          id={tooltipId}
          ref={tooltipRef}
          role="tooltip"
          style={tooltipStyle}
        >
          <span>
            {ability.label}
            {ability.level === null
              ? ''
              : ` · Lv.${ability.level}`}
          </span>
          <strong>{ability.displayName}</strong>
          <p>{ability.description}</p>
          <AbilityGrowthButton ability={ability} />
        </div>,
        document.body,
      )
    : null

  return (
    <div
      className={combinedClassName}
      ref={containerRef}
      onPointerEnter={() => dispatch({
        type: 'pointer_enter',
      })}
      onPointerLeave={() => dispatch({
        type: 'pointer_leave',
      })}
    >
      <button
        type="button"
        className={triggerClassName}
        aria-describedby={isVisible ? tooltipId : undefined}
        aria-expanded={isVisible}
        aria-label={[
          `${ability.label}：${ability.displayName}`,
          ability.level === null ? null : `Lv.${ability.level}`,
        ].filter(Boolean).join('，')}
        onBlur={() => {
          if (!isAbilityGrowthModalActive()) {
            dispatch({
              type: 'blur',
            })
          }
        }}
        onClick={() => dispatch({
          type: 'toggle_pin',
        })}
        onFocus={() => dispatch({
          type: 'focus',
        })}
        ref={triggerRef}
      >
        {children}
      </button>
      {tooltip}
    </div>
  )
}
