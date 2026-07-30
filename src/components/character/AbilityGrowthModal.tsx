import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useReducer,
  useRef,
} from 'react'
import type {
  ReactNode,
} from 'react'
import {
  createPortal,
} from 'react-dom'
import {
  INITIAL_ABILITY_GROWTH_MODAL_STATE,
  reduceAbilityGrowthModalState,
} from './abilityGrowthModalState.ts'
import type {
  AbilityGrowthModalRequest,
} from './abilityGrowthModalState.ts'
import {
  AbilityGrowthModalContext,
} from './abilityGrowthModalContext.ts'
import {
  getCharacterAbilityGrowth,
} from './getCharacterAbilityGrowth.ts'
import './AbilityGrowthModal.scss'

interface AbilityGrowthModalProviderProps {
  readonly children: ReactNode
}

export function AbilityGrowthModalProvider({
  children,
}: AbilityGrowthModalProviderProps) {
  const headingId = useId()
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const returnFocusElementRef = useRef<HTMLElement | null>(null)
  const requestRef =
    useRef<AbilityGrowthModalRequest | null>(null)
  const [state, dispatch] = useReducer(
    reduceAbilityGrowthModalState,
    INITIAL_ABILITY_GROWTH_MODAL_STATE,
  )
  const closeAbilityGrowth = useCallback(() => {
    requestRef.current = null
    dispatch({ type: 'close' })

    const returnFocusElement = returnFocusElementRef.current
    returnFocusElementRef.current = null

    globalThis.requestAnimationFrame(() => {
      if (returnFocusElement?.isConnected) {
        returnFocusElement.focus()
      }
    })
  }, [])
  const openAbilityGrowth = useCallback((
    request: AbilityGrowthModalRequest,
    returnFocusElement: HTMLElement,
  ) => {
    returnFocusElementRef.current = returnFocusElement
    requestRef.current = request
    dispatch({
      request,
      type: 'open',
    })
  }, [])
  const isAbilityGrowthModalActive = useCallback(
    () => requestRef.current !== null,
    [],
  )
  const contextValue = useMemo(
    () => ({
      closeAbilityGrowth,
      isAbilityGrowthModalActive,
      openAbilityGrowth,
    }),
    [
      closeAbilityGrowth,
      isAbilityGrowthModalActive,
      openAbilityGrowth,
    ],
  )

  useEffect(() => {
    if (!state.request) {
      return
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab') {
        event.preventDefault()
        closeButtonRef.current?.focus()
        return
      }

      if (event.key !== 'Escape') {
        return
      }

      event.preventDefault()
      closeAbilityGrowth()
    }

    closeButtonRef.current?.focus()
    globalThis.addEventListener('keydown', handleKeyDown)

    return () => {
      globalThis.removeEventListener('keydown', handleKeyDown)
    }
  }, [closeAbilityGrowth, state.request])

  const request = state.request
  const growth = !request
    ? null
    : request.kind === 'active_skill'
      ? getCharacterAbilityGrowth({
        kind: 'active_skill',
        skillId: request.abilityId,
      })
      : getCharacterAbilityGrowth({
        kind: 'passive_ability',
        skillId: request.abilityId,
      })
  const modal = request && growth
    && typeof document !== 'undefined'
    ? createPortal(
      <div
        className="ability-growth-modal"
        data-ability-growth-modal
        onPointerDown={(event) => {
          if (event.target === event.currentTarget) {
            event.stopPropagation()
            closeAbilityGrowth()
          }
        }}
      >
        <section
          className="ability-growth-modal__dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby={headingId}
        >
          <header>
            <div>
              <p className="section-kicker">Ability Growth</p>
              <h2 id={headingId}>
                {request.displayName}・完整成長
              </h2>
            </div>
            <button
              type="button"
              ref={closeButtonRef}
              onClick={closeAbilityGrowth}
            >
              關閉
            </button>
          </header>

          <div className="ability-growth-modal__content">
            {growth.kind === 'passive_ability' ? (
              <dl>
                {growth.levels.map((level) => (
                  <div key={level.level}>
                    <dt>Lv.{level.level}</dt>
                    <dd>{level.description}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <>
                <section>
                  <h3>共同成長</h3>
                  <dl>
                    {growth.commonLevels.map((level) => (
                      <div key={level.level}>
                        <dt>Lv.{level.level}</dt>
                        <dd>{level.description}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
                {growth.branches.map((branch) => (
                  <section key={branch.branch}>
                    <div className="ability-growth-modal__branch-heading">
                      <h3>
                        {branch.branch}・{branch.displayName}
                      </h3>
                      {request.kind === 'active_skill'
                        && request.currentBranch
                        === branch.branch ? (
                        <em>已選分支・不可重選</em>
                      ) : null}
                    </div>
                    <p>{branch.finalDescription}</p>
                    <dl>
                      {branch.levels.map((level) => (
                        <div key={level.level}>
                          <dt>Lv.{level.level}</dt>
                          <dd>{level.description}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                ))}
              </>
            )}
          </div>
        </section>
      </div>,
      document.body,
    )
    : null

  return (
    <AbilityGrowthModalContext.Provider value={contextValue}>
      {children}
      {modal}
    </AbilityGrowthModalContext.Provider>
  )
}
