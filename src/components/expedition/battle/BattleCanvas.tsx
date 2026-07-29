import {
  useEffect,
  useRef,
  useState,
} from 'react'
import {
  Application,
} from 'pixi.js'
import type {
  Ticker,
} from 'pixi.js'
import {
  BATTLE_CONFIG,
} from '../../../configs/combat/battleConfig.ts'
import {
  COMBAT_FEEDBACK_CONFIG,
} from '../../../configs/combat/combatFeedback.ts'
import {
  COMBAT_HUD_CONFIG,
} from '../../../configs/combat/combatHud.ts'
import {
  BattleRunner,
} from '../../../service/combat/battle/BattleRunner.ts'
import type {
  BattleOutcome,
  BattleSetup,
} from '../../../service/combat/battle/combatTypes.ts'
import {
  BattleScene,
} from './BattleScene.ts'
import {
  createBattleHudSnapshot,
} from './battleHudPresentation.ts'
import type {
  BattlePresentationUpdate,
} from './battleHudPresentation.ts'
import {
  destroyCharacterPortraitTextures,
  loadCharacterPortraitTextures,
} from './characterPortraitTextures.ts'
import type {
  CharacterPortraitTextureMap,
} from './characterPortraitTextures.ts'

interface BattleCanvasProps {
  readonly setup: BattleSetup
  readonly onBattleFinished: (outcome: BattleOutcome) => void
  readonly onBattlePresentation: (
    update: BattlePresentationUpdate,
  ) => void
}

const MILLISECONDS_PER_SECOND = 1_000

export function BattleCanvas({
  setup,
  onBattleFinished,
  onBattlePresentation,
}: BattleCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [initializationError, setInitializationError] = useState<
    string | null
  >(null)

  useEffect(() => {
    const host = hostRef.current

    if (!host) {
      return
    }

    const canvasHost: HTMLDivElement = host
    const application = new Application()
    const runner = new BattleRunner(setup, BATTLE_CONFIG)
    let battleScene: BattleScene | null = null
    let isDisposed = false
    let hasReportedOutcome = false
    let hudElapsedSeconds = 0
    let previousSimulationTimestampMilliseconds =
      performance.now()
    let tickerCallback: ((ticker: Ticker) => void) | null = null
    let portraitTextures: CharacterPortraitTextureMap | null = null

    onBattlePresentation({
      ...createBattleHudSnapshot(
        runner.getRenderFrame().current,
      ),
      events: [],
    })

    async function initializeBattleCanvas(): Promise<void> {
      await application.init({
        resizeTo: canvasHost,
        backgroundAlpha: 0,
        antialias: true,
        autoDensity: true,
        resolution: Math.min(
          globalThis.devicePixelRatio ?? 1,
          2,
        ),
        preference: 'webgl',
      })
      portraitTextures = await loadCharacterPortraitTextures()

      if (isDisposed) {
        destroyCharacterPortraitTextures(portraitTextures)
        portraitTextures = null
        application.destroy({
          removeView: true,
          releaseGlobalResources: false,
        })
        return
      }

      application.canvas.className = 'battle-canvas'
      application.canvas.setAttribute('role', 'img')
      application.canvas.setAttribute(
        'aria-label',
        '我方位於左側、敵方位於右側的橫向戰鬥畫面',
      )
      canvasHost.appendChild(application.canvas)
      battleScene = new BattleScene(
        application.stage,
        BATTLE_CONFIG,
        COMBAT_FEEDBACK_CONFIG,
        portraitTextures,
      )
      battleScene.sync(
        runner.getRenderFrame(),
        [],
        0,
        application.screen.width,
        application.screen.height,
      )

      tickerCallback = (ticker) => {
        const currentSimulationTimestampMilliseconds =
          performance.now()
        const elapsedSeconds = Math.max(
          0,
          (
            currentSimulationTimestampMilliseconds
            - previousSimulationTimestampMilliseconds
          ) / MILLISECONDS_PER_SECOND,
        )
        const animationElapsedSeconds =
          ticker.deltaMS / MILLISECONDS_PER_SECOND
        const isCatchUp =
          elapsedSeconds
          > BATTLE_CONFIG.maximumAdvanceSecondsPerTick

        previousSimulationTimestampMilliseconds =
          currentSimulationTimestampMilliseconds

        const events = runner.advanceElapsedTime(elapsedSeconds)
        const renderFrame = runner.getRenderFrame()

        battleScene?.sync(
          renderFrame,
          isCatchUp ? [] : events,
          animationElapsedSeconds,
          application.screen.width,
          application.screen.height,
        )

        const outcome = renderFrame.current.outcome
        const shouldUpdateHud =
          events.length > 0
          || hudElapsedSeconds + elapsedSeconds
            >= COMBAT_HUD_CONFIG.snapshotUpdateIntervalSeconds
          || outcome !== null

        hudElapsedSeconds += elapsedSeconds

        if (shouldUpdateHud) {
          onBattlePresentation({
            ...createBattleHudSnapshot(renderFrame.current),
            events,
          })
          hudElapsedSeconds = 0
        }

        if (outcome !== null && !hasReportedOutcome) {
          hasReportedOutcome = true
          onBattleFinished(outcome)

          if (tickerCallback) {
            application.ticker.remove(tickerCallback)
          }
        }
      }
      application.ticker.add(tickerCallback)
    }

    setInitializationError(null)
    initializeBattleCanvas().catch((error: unknown) => {
      if (isDisposed) {
        return
      }

      const message =
        error instanceof Error ? error.message : String(error)

      setInitializationError(
        `戰鬥畫面初始化失敗：${message}`,
      )
    })

    return () => {
      isDisposed = true

      if (tickerCallback) {
        application.ticker.remove(tickerCallback)
      }

      battleScene?.destroy()
      if (portraitTextures) {
        destroyCharacterPortraitTextures(portraitTextures)
      }

      if (application.renderer) {
        application.destroy({
          removeView: true,
          releaseGlobalResources: false,
        })
      }
    }
  }, [onBattleFinished, onBattlePresentation, setup])

  return (
    <div className="battle-viewport__canvas-shell" ref={hostRef}>
      {initializationError ? (
        <p className="battle-viewport__error" role="alert">
          {initializationError}
        </p>
      ) : null}
    </div>
  )
}
