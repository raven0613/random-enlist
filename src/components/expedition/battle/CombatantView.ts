import {
  Container,
  Graphics,
  GraphicsContext,
  Sprite,
  Text,
} from 'pixi.js'
import type {
  CombatantState,
} from '../../../service/combat/battle/combatTypes.ts'
import type {
  CharacterPortraitTextureMap,
} from './characterPortraitTextures.ts'

const BODY_WIDTH = 32
const BODY_HEIGHT = 42
const HEALTH_BAR_HEIGHT = 4
const SKILL_BAR_HEIGHT = 5
const OUTPOST_WINDUP_HEIGHT = 3
const ATTACK_FLASH_SECONDS = 0.12
const SKILL_FLASH_SECONDS = 0.2

const PLAYER_BODY_CONTEXT = new GraphicsContext()
  .roundRect(
    -BODY_WIDTH / 2,
    -BODY_HEIGHT,
    BODY_WIDTH,
    BODY_HEIGHT,
    6,
  )
  .fill(0xe9ddbd)
  .stroke({
    color: 0x413a2f,
    width: 2,
  })

const ENEMY_BODY_CONTEXT = new GraphicsContext()
  .roundRect(
    -BODY_WIDTH / 2,
    -BODY_HEIGHT,
    BODY_WIDTH,
    BODY_HEIGHT,
    6,
  )
  .fill(0xb76552)
  .stroke({
    color: 0x413a2f,
    width: 2,
  })

const HEALTH_BACKGROUND_CONTEXT = new GraphicsContext()
  .rect(
    0,
    0,
    BODY_WIDTH,
    HEALTH_BAR_HEIGHT,
  )
  .fill(0x4e4038)

const HEALTH_FILL_CONTEXT = new GraphicsContext()
  .rect(
    0,
    0,
    BODY_WIDTH,
    HEALTH_BAR_HEIGHT,
  )
  .fill(0x67965e)

const SKILL_BACKGROUND_CONTEXT = new GraphicsContext()
  .rect(0, 0, BODY_WIDTH, SKILL_BAR_HEIGHT)
  .fill(0x403954)

const SKILL_FILL_CONTEXT = new GraphicsContext()
  .rect(0, 0, BODY_WIDTH, SKILL_BAR_HEIGHT)
  .fill(0x8b78cf)

const FACING_MARKER_CONTEXT = new GraphicsContext()
  .poly([
    0,
    -5,
    8,
    0,
    0,
    5,
  ])
  .fill(0x413a2f)

const OUTPOST_WINDUP_BACKGROUND_CONTEXT = new GraphicsContext()
  .rect(0, 0, BODY_WIDTH, OUTPOST_WINDUP_HEIGHT)
  .fill(0x4e4038)

const OUTPOST_WINDUP_FILL_CONTEXT = new GraphicsContext()
  .rect(0, 0, BODY_WIDTH, OUTPOST_WINDUP_HEIGHT)
  .fill(0xe2a23c)

export class CombatantView {
  public readonly container: Container

  readonly #body: Graphics | Sprite
  readonly #usesPortraitSprite: boolean
  readonly #facingMarker: Graphics
  readonly #healthBackground: Graphics
  readonly #healthFill: Graphics
  readonly #skillBackground: Graphics
  readonly #skillFill: Graphics
  readonly #nameLabel: Text
  readonly #controlLabel: Text
  readonly #modifierLabel: Text
  readonly #outpostWindupBackground: Graphics
  readonly #outpostWindupFill: Graphics
  readonly #outpostWindupLabel: Text
  #attackFlashRemainingSeconds = 0
  #skillFlashRemainingSeconds = 0

  public constructor(
    combatant: CombatantState,
    portraitTextures: CharacterPortraitTextureMap = new Map(),
  ) {
    this.container = new Container({
      label: `combatant-${combatant.instanceId}`,
    })
    const portraitTexture = combatant.portraitId
      ? portraitTextures.get(combatant.portraitId)
      : undefined

    this.#usesPortraitSprite = portraitTexture !== undefined
    this.#body = portraitTexture
      ? new Sprite({
          texture: portraitTexture,
          anchor: {
            x: 0.5,
            y: 1,
          },
          label: `portrait-${combatant.portraitId}`,
        })
      : new Graphics({
          context:
            combatant.teamId === 'player'
              ? PLAYER_BODY_CONTEXT
              : ENEMY_BODY_CONTEXT,
        })
    this.#facingMarker = new Graphics({
      context: FACING_MARKER_CONTEXT,
    })
    this.#healthBackground = new Graphics({
      context: HEALTH_BACKGROUND_CONTEXT,
      label: 'health-background',
    })
    this.#healthFill = new Graphics({
      context: HEALTH_FILL_CONTEXT,
      label: 'health-fill',
    })
    this.#skillBackground = new Graphics({
      context: SKILL_BACKGROUND_CONTEXT,
      label: 'skill-background',
    })
    this.#skillFill = new Graphics({
      context: SKILL_FILL_CONTEXT,
      label: 'skill-fill',
    })
    this.#nameLabel = new Text({
      text: combatant.displayName,
      style: {
        fill: 0x332f28,
        fontFamily: 'sans-serif',
        fontSize: 10,
        fontWeight: '700',
        stroke: {
          color: 0xf3ecd9,
          width: 3,
        },
      },
    })
    this.#controlLabel = new Text({
      text: '',
      style: {
        fill: 0xffffff,
        fontFamily: 'sans-serif',
        fontSize: 12,
        fontWeight: '800',
        stroke: {
          color: 0x3b3152,
          width: 3,
        },
      },
    })
    this.#modifierLabel = new Text({
      text: '',
      style: {
        fill: 0xfff1a8,
        fontFamily: 'sans-serif',
        fontSize: 11,
        fontWeight: '800',
        stroke: {
          color: 0x4a3d2a,
          width: 3,
        },
      },
    })
    this.#outpostWindupBackground = new Graphics({
      context: OUTPOST_WINDUP_BACKGROUND_CONTEXT,
      label: 'outpost-windup-background',
    })
    this.#outpostWindupFill = new Graphics({
      context: OUTPOST_WINDUP_FILL_CONTEXT,
      label: 'outpost-windup-fill',
    })
    this.#outpostWindupLabel = new Text({
      label: 'outpost-windup-label',
      text: '攻擊據點',
      style: {
        fill: 0xfff1a8,
        fontFamily: 'sans-serif',
        fontSize: 9,
        fontWeight: '800',
        stroke: { color: 0x4a3025, width: 3 },
      },
    })

    this.#nameLabel.anchor.set(0.5, 1)
    this.#nameLabel.y = -BODY_HEIGHT - 17
    this.#controlLabel.anchor.set(0.5)
    this.#controlLabel.y = -BODY_HEIGHT / 2
    this.#modifierLabel.anchor.set(0.5)
    this.#modifierLabel.y = -BODY_HEIGHT + 8
    this.#outpostWindupBackground.y = -BODY_HEIGHT + 3
    this.#outpostWindupFill.y = -BODY_HEIGHT + 3
    this.#outpostWindupLabel.anchor.set(0.5)
    this.#outpostWindupLabel.y = -BODY_HEIGHT + 12
    this.#healthBackground.y = -BODY_HEIGHT - 7
    this.#healthFill.y = -BODY_HEIGHT - 7
    this.#skillBackground.y = -BODY_HEIGHT - 13
    this.#skillFill.y = -BODY_HEIGHT - 13

    this.container.addChild(
      this.#body,
      this.#facingMarker,
      this.#healthBackground,
      this.#healthFill,
      this.#skillBackground,
      this.#skillFill,
      this.#nameLabel,
      this.#controlLabel,
      this.#modifierLabel,
      this.#outpostWindupBackground,
      this.#outpostWindupFill,
      this.#outpostWindupLabel,
    )
  }

  public triggerBasicAttack(): void {
    this.#attackFlashRemainingSeconds = ATTACK_FLASH_SECONDS
  }

  public triggerActiveSkill(): void {
    this.#skillFlashRemainingSeconds = SKILL_FLASH_SECONDS
  }

  public getCombatTextAnchor(): {
    readonly x: number
    readonly y: number
  } {
    return {
      x: this.container.x,
      y: this.container.y - BODY_HEIGHT,
    }
  }

  public sync(
    combatant: CombatantState,
    positionX: number,
    baselineY: number,
    pixelWidth: number,
    elapsedSeconds: number,
    modifierDirection: 'buff' | 'debuff' | null = null,
  ): void {
    const widthScale = pixelWidth / BODY_WIDTH
    const healthRatio = Math.min(
      1,
      Math.max(
        0,
        combatant.currentHealth / combatant.stats.health,
      ),
    )
    const facingDirection =
      combatant.facing === 'right' ? 1 : -1
    const skillRatio = Math.min(
      1,
      Math.max(0, combatant.activeSkillProgress),
    )
    const outpostAction =
      combatant.currentAction?.type === 'outpost_attack'
        ? combatant.currentAction
        : null
    const outpostWindupRatio = outpostAction
      && outpostAction.totalSeconds > 0
        ? Math.min(
            1,
            Math.max(
              0,
              1 - outpostAction.remainingSeconds
                / outpostAction.totalSeconds,
            ),
          )
        : 0

    this.#attackFlashRemainingSeconds = Math.max(
      0,
      this.#attackFlashRemainingSeconds - elapsedSeconds,
    )
    this.#skillFlashRemainingSeconds = Math.max(
      0,
      this.#skillFlashRemainingSeconds - elapsedSeconds,
    )
    this.container.position.set(positionX, baselineY)
    this.container.alpha = combatant.isAlive ? 1 : 0.2
    if (this.#usesPortraitSprite) {
      this.#body.width = pixelWidth
      this.#body.height = BODY_HEIGHT
    } else {
      this.#body.scale.x = widthScale
    }
    this.#body.tint =
      this.#attackFlashRemainingSeconds > 0
        ? 0xffd070
        : this.#skillFlashRemainingSeconds > 0
          ? 0xb998ff
        : 0xffffff
    this.#healthBackground.x = -pixelWidth / 2
    this.#healthFill.x = -pixelWidth / 2
    this.#healthBackground.scale.x = widthScale
    this.#healthFill.scale.x = widthScale * healthRatio
    this.#skillBackground.x = -pixelWidth / 2
    this.#skillFill.x = -pixelWidth / 2
    this.#skillBackground.scale.x = widthScale
    this.#skillFill.scale.x = widthScale * skillRatio
    this.#outpostWindupBackground.x = -pixelWidth / 2
    this.#outpostWindupFill.x = -pixelWidth / 2
    this.#outpostWindupBackground.scale.x = widthScale
    this.#outpostWindupFill.scale.x =
      widthScale * outpostWindupRatio
    this.#outpostWindupBackground.visible = outpostAction !== null
    this.#outpostWindupFill.visible = outpostAction !== null
    this.#outpostWindupLabel.visible = outpostAction !== null
    const controlText = combatant.statuses.some(
      ({ payload }) =>
        payload.type === 'control'
        && payload.controlType === 'stun',
    )
      ? '暈'
      : combatant.statuses.some(
          ({ payload }) =>
            payload.type === 'control'
            && payload.controlType === 'sleep',
        )
        ? '眠'
        : ''
    const modifierText =
      modifierDirection === 'buff'
        ? '↑'
        : modifierDirection === 'debuff'
          ? '↓'
          : ''

    if (this.#controlLabel.text !== controlText) {
      this.#controlLabel.text = controlText
    }

    if (this.#modifierLabel.text !== modifierText) {
      this.#modifierLabel.text = modifierText
    }
    this.#facingMarker.x =
      facingDirection * (pixelWidth / 2 + 4)
    this.#facingMarker.y = -BODY_HEIGHT / 2
    this.#facingMarker.scale.x = facingDirection
  }

  public destroy(): void {
    this.container.removeFromParent()
    this.container.destroy({
      children: true,
    })
  }
}
