import {
  Container,
  Graphics,
  Text,
} from 'pixi.js'
import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import type {
  CombatFeedbackConfig,
} from '../../../configs/combat/combatFeedback.ts'
import {
  COMBAT_HUD_CONFIG,
} from '../../../configs/combat/combatHud.ts'
import type {
  BattleEvent,
  BattleRenderFrame,
} from '../../../service/combat/battle/combatTypes.ts'
import {
  CombatTextLayer,
} from './CombatTextLayer.ts'
import {
  CombatantView,
} from './CombatantView.ts'
import {
  DefenseOutpostView,
} from './DefenseOutpostView.ts'
import {
  ProjectileView,
} from './ProjectileView.ts'
import type {
  CharacterPortraitTextureMap,
} from './characterPortraitTextures.ts'

const HORIZONTAL_PADDING = 18

export class BattleScene {
  readonly #root = new Container({
    label: 'battle-scene',
  })
  readonly #background = new Graphics()
  readonly #combatantLayer = new Container({
    label: 'combatants',
  })
  readonly #outpostLayer = new Container({
    label: 'outpost',
  })
  readonly #projectileLayer = new Container({
    label: 'projectiles',
  })
  readonly #combatTextLayer: CombatTextLayer
  readonly #playerLabel = new Text({
    text: '我方',
    style: {
      fill: 0x4d4336,
      fontFamily: 'sans-serif',
      fontSize: 11,
      fontWeight: '700',
    },
  })
  readonly #enemyLabel = new Text({
    text: '敵方',
    style: {
      fill: 0x7d352b,
      fontFamily: 'sans-serif',
      fontSize: 11,
      fontWeight: '700',
    },
  })
  readonly #outcomeLabel = new Text({
    text: '',
    style: {
      fill: 0x332f28,
      fontFamily: 'serif',
      fontSize: 24,
      fontWeight: '700',
      stroke: {
        color: 0xf3ecd9,
        width: 5,
      },
    },
  })
  readonly #combatantViews = new Map<string, CombatantView>()
  readonly #projectileViews = new Map<string, ProjectileView>()
  readonly #battleConfig: BattleConfig
  readonly #portraitTextures: CharacterPortraitTextureMap
  #outpostView: DefenseOutpostView | null = null
  #viewportWidth = 0
  #viewportHeight = 0

  public constructor(
    stage: Container,
    battleConfig: BattleConfig,
    combatFeedbackConfig: CombatFeedbackConfig,
    portraitTextures: CharacterPortraitTextureMap,
  ) {
    this.#battleConfig = battleConfig
    this.#portraitTextures = portraitTextures
    this.#combatTextLayer = new CombatTextLayer(
      combatFeedbackConfig,
    )
    this.#outcomeLabel.anchor.set(0.5)
    this.#root.addChild(
      this.#background,
      this.#outpostLayer,
      this.#combatantLayer,
      this.#projectileLayer,
      this.#combatTextLayer.container,
      this.#playerLabel,
      this.#enemyLabel,
      this.#outcomeLabel,
    )
    stage.addChild(this.#root)
  }

  #resize(width: number, height: number): void {
    if (
      width === this.#viewportWidth
      && height === this.#viewportHeight
    ) {
      return
    }

    this.#viewportWidth = width
    this.#viewportHeight = height
    this.#background.clear()
    this.#background
      .rect(0, 0, width, height)
      .fill({
        color: 0xc9bfa6,
        alpha: 0.25,
      })
    this.#playerLabel.position.set(HORIZONTAL_PADDING, 12)
    this.#enemyLabel.position.set(
      Math.max(
        HORIZONTAL_PADDING,
        width - HORIZONTAL_PADDING - this.#enemyLabel.width,
      ),
      12,
    )
    this.#outcomeLabel.position.set(width / 2, height * 0.28)
  }

  #worldToPixels(positionX: number): number {
    const battlefieldWidth =
      this.#battleConfig.battlefieldMaximumX
      - this.#battleConfig.battlefieldMinimumX
    const playablePixelWidth = Math.max(
      0,
      this.#viewportWidth - HORIZONTAL_PADDING * 2,
    )

    return HORIZONTAL_PADDING
      + (
        (
          positionX
          - this.#battleConfig.battlefieldMinimumX
        )
        / battlefieldWidth
      ) * playablePixelWidth
  }

  #getPixelWidth(unitWidth: number): number {
    const battlefieldWidth =
      this.#battleConfig.battlefieldMaximumX
      - this.#battleConfig.battlefieldMinimumX
    const playablePixelWidth = Math.max(
      0,
      this.#viewportWidth - HORIZONTAL_PADDING * 2,
    )

    return (unitWidth / battlefieldWidth)
      * playablePixelWidth
  }

  public sync(
    frame: BattleRenderFrame,
    events: readonly BattleEvent[],
    elapsedSeconds: number,
    viewportWidth: number,
    viewportHeight: number,
  ): void {
    this.#resize(viewportWidth, viewportHeight)
    const isDefenseBattle = frame.current.scenario.type === 'defense'

    this.#playerLabel.visible = !isDefenseBattle
    this.#enemyLabel.visible = !isDefenseBattle

    const previousById = new Map(
      frame.previous.combatants.map((combatant) => [
        combatant.instanceId,
        combatant,
      ]),
    )
    const currentById = new Map(
      frame.current.combatants.map((combatant) => [
        combatant.instanceId,
        combatant,
      ]),
    )
    const currentIds = new Set(currentById.keys())
    const previousProjectilesById = new Map(
      frame.previous.projectiles.map((projectile) => [
        projectile.id,
        projectile,
      ]),
    )
    const currentProjectileIds = new Set(
      frame.current.projectiles.map(({ id }) => id),
    )
    const attackRatioByTargetId = new Map<string, number>()

    for (const combatant of frame.current.combatants) {
      const attackRatio = combatant.statuses.reduce(
        (total, status) =>
          status.payload.type === 'attribute_modifier'
          && status.payload.attribute === 'attack'
            ? total + status.payload.ratio * status.stacks
            : total,
        0,
      )

      attackRatioByTargetId.set(
        combatant.instanceId,
        attackRatio,
      )
    }
    const baselineY = Math.max(
      0,
      viewportHeight
        - COMBAT_HUD_CONFIG.battlefieldBottomPaddingPixels,
    )

    if (frame.current.scenario.type === 'defense') {
      if (!this.#outpostView) {
        this.#outpostView = new DefenseOutpostView()
        this.#outpostLayer.addChild(this.#outpostView.container)
      }

      this.#outpostView.sync(
        frame.current.scenario.outpost,
        this.#worldToPixels(
          frame.current.scenario.outpost.positionX,
        ),
        baselineY,
        this.#getPixelWidth(
          frame.current.scenario.outpost.unitWidth,
        ),
      )
    } else if (this.#outpostView) {
      this.#outpostView.destroy()
      this.#outpostView = null
    }

    for (const combatant of frame.current.combatants) {
      let combatantView = this.#combatantViews.get(
        combatant.instanceId,
      )

      if (!combatantView) {
        combatantView = new CombatantView(
          combatant,
          this.#portraitTextures,
        )
        this.#combatantViews.set(
          combatant.instanceId,
          combatantView,
        )
        this.#combatantLayer.addChild(combatantView.container)
      }

      const previous =
        previousById.get(combatant.instanceId) ?? combatant
      const interpolatedPositionX =
        previous.positionX
        + (
          combatant.positionX - previous.positionX
        ) * frame.interpolationAlpha

      combatantView.sync(
        combatant,
        this.#worldToPixels(interpolatedPositionX),
        baselineY,
        this.#getPixelWidth(combatant.unitWidth),
        elapsedSeconds,
        (attackRatioByTargetId.get(combatant.instanceId) ?? 0) > 0
          ? 'buff'
          : (attackRatioByTargetId.get(combatant.instanceId) ?? 0) < 0
            ? 'debuff'
            : null,
      )
    }

    for (const [combatantId, combatantView] of this.#combatantViews) {
      if (!currentIds.has(combatantId)) {
        combatantView.destroy()
        this.#combatantViews.delete(combatantId)
      }
    }

    for (const projectile of frame.current.projectiles) {
      let projectileView = this.#projectileViews.get(projectile.id)

      if (!projectileView) {
        projectileView = new ProjectileView(projectile)
        this.#projectileViews.set(projectile.id, projectileView)
        this.#projectileLayer.addChild(projectileView.graphic)
      }

      const previous =
        previousProjectilesById.get(projectile.id) ?? projectile
      const interpolatedPositionX =
        previous.positionX
        + (
          projectile.positionX - previous.positionX
        ) * frame.interpolationAlpha

      projectileView.sync(
        this.#worldToPixels(interpolatedPositionX),
        baselineY - 22,
      )
    }

    for (const [projectileId, projectileView] of this.#projectileViews) {
      if (!currentProjectileIds.has(projectileId)) {
        projectileView.destroy()
        this.#projectileViews.delete(projectileId)
      }
    }

    this.#combatTextLayer.update(elapsedSeconds)

    for (const event of events) {
      if (event.type === 'basic_attack') {
        this.#combatantViews
          .get(event.attackerId)
          ?.triggerBasicAttack()
      } else if (event.type === 'active_skill_started') {
        this.#combatantViews
          .get(event.casterId)
          ?.triggerActiveSkill()
      } else if (event.type === 'damage') {
        const target = currentById.get(event.targetId)
        const targetAnchor = this.#combatantViews
          .get(event.targetId)
          ?.getCombatTextAnchor()
        const sourceX = this.#combatantViews
          .get(event.sourceId)
          ?.getCombatTextAnchor().x

        if (target && targetAnchor) {
          this.#combatTextLayer.spawn(
            event,
            targetAnchor,
            sourceX ?? null,
            target.stats.health,
          )
        }
      }
    }

    const outcomeText =
      frame.current.outcome === 'player_victory'
        ? '戰鬥勝利'
        : frame.current.outcome === 'player_defeat'
          ? '戰鬥失敗'
          : ''

    if (this.#outcomeLabel.text !== outcomeText) {
      this.#outcomeLabel.text = outcomeText
    }
  }

  public destroy(): void {
    for (const combatantView of this.#combatantViews.values()) {
      combatantView.destroy()
    }

    this.#combatantViews.clear()

    for (const projectileView of this.#projectileViews.values()) {
      projectileView.destroy()
    }

    this.#projectileViews.clear()
    this.#outpostView?.destroy()
    this.#outpostView = null
    this.#combatTextLayer.destroy()
    this.#root.removeFromParent()
    this.#root.destroy({
      children: true,
    })
  }
}
