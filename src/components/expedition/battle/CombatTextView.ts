import {
  BitmapText,
} from 'pixi.js'
import type {
  CombatFeedbackConfig,
} from '../../../configs/combat/combatFeedback.ts'
import type {
  BattleDamageEvent,
} from '../../../service/combat/battle/combatTypes.ts'
import {
  sampleCombatTextAnimation,
} from './combatTextAnimation.ts'
import type {
  CombatTextPresentation,
} from './combatTextPresentation.ts'

export class CombatTextView {
  public readonly text: BitmapText
  public targetId = ''
  public sourceKey = ''
  public slotIndex = 0
  public priority = 0
  public damage = 0
  public elapsedSeconds = 0

  #originX = 0
  #originY = 0
  #horizontalDirection: -1 | 1 = 1
  #baseScale = 1
  #baseAlpha = 1
  #isHeavy = false
  readonly #config: CombatFeedbackConfig

  public constructor(
    config: CombatFeedbackConfig,
  ) {
    this.#config = config
    this.text = new BitmapText({
      text: '0',
      style: {
        fontFamily: config.font.bitmapFontName,
        fontSize: config.font.atlasFontSize,
        fill: 0xffffff,
      },
    })
    this.text.anchor.set(0.5)
    this.text.visible = false
  }

  public reset(
    event: BattleDamageEvent,
    presentation: CombatTextPresentation,
    sourceKey: string,
    originX: number,
    originY: number,
    horizontalDirection: -1 | 1,
    slotIndex: number,
  ): void {
    this.targetId = event.targetId
    this.sourceKey = sourceKey
    this.slotIndex = slotIndex
    this.priority =
      this.#config.priorityByDamageKind[event.kind]
    this.damage = event.finalDamage
    this.elapsedSeconds = 0
    this.#originX = originX
    this.#originY = originY
    this.#horizontalDirection = horizontalDirection
    this.#baseScale =
      presentation.fontSize
      / this.#config.font.atlasFontSize
    this.#baseAlpha = presentation.alpha
    this.#isHeavy = presentation.isHeavy
    this.text.text = String(Math.max(0, Math.round(this.damage)))
    this.text.tint = presentation.color
    this.text.visible = true
    this.update(0)
  }

  public mergeDamage(damage: number): void {
    this.damage += damage
    this.text.text = String(
      Math.max(0, Math.round(this.damage)),
    )
  }

  public update(elapsedSeconds: number): boolean {
    this.elapsedSeconds += elapsedSeconds
    const sample = sampleCombatTextAnimation(
      this.#config.animation,
      this.elapsedSeconds,
      this.#horizontalDirection,
      this.#isHeavy
        ? this.#config.heavyDamage.peakScaleMultiplier
        : 1,
    )

    this.text.position.set(
      this.#originX + sample.offsetX,
      this.#originY + sample.offsetY,
    )
    this.text.scale.set(this.#baseScale * sample.scale)
    this.text.alpha = this.#baseAlpha * sample.alpha

    return sample.finished
  }

  public release(): void {
    this.text.visible = false
  }
}
