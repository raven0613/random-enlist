import {
  useEffect,
  useId,
  useReducer,
  useRef,
} from 'react'
import type {
  ReactNode,
} from 'react'
import type {
  CharacterAbilityDetail,
} from './getCharacterAbilityDetails.ts'
import {
  INITIAL_ABILITY_TOOLTIP_STATE,
  isAbilityTooltipVisible,
  reduceAbilityTooltipState,
} from './abilityTooltipState.ts'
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
  const tooltipId = useId()
  const containerRef = useRef<HTMLDivElement>(null)
  const [state, dispatch] = useReducer(
    reduceAbilityTooltipState,
    INITIAL_ABILITY_TOOLTIP_STATE,
  )
  const isVisible = isAbilityTooltipVisible(state)
  const combinedClassName = [
    'character-ability-tooltip',
    isVisible ? 'character-ability-tooltip--visible' : '',
    className,
  ].filter(Boolean).join(' ')

  useEffect(() => {
    if (!state.isPinned) {
      return
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node
        && containerRef.current?.contains(event.target)
      ) {
        return
      }

      dispatch({
        type: 'dismiss',
      })
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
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
  }, [state.isPinned])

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
        aria-describedby={tooltipId}
        aria-expanded={isVisible}
        aria-label={[
          `${ability.label}：${ability.displayName}`,
          ability.progressText,
        ].filter(Boolean).join('，')}
        onBlur={() => dispatch({
          type: 'blur',
        })}
        onClick={() => dispatch({
          type: 'toggle_pin',
        })}
        onFocus={() => dispatch({
          type: 'focus',
        })}
      >
        {children}
      </button>

      <div
        className="character-ability-tooltip__content"
        id={tooltipId}
        role="tooltip"
        aria-hidden={!isVisible}
      >
        <span>
          {ability.label}
          {ability.progressText
            ? ` · ${ability.progressText}`
            : ''}
        </span>
        <strong>{ability.displayName}</strong>
        <p>{ability.description}</p>
      </div>
    </div>
  )
}
