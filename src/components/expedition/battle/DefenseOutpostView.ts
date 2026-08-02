import {
  Container,
  Graphics,
  GraphicsContext,
  Text,
} from 'pixi.js'
import type {
  DefenseOutpostState,
} from '../../../service/combat/battle/combatTypes.ts'

const METER_WIDTH = 44
const METER_HEIGHT = 5

const FLAG_CONTEXT = new GraphicsContext()
  .rect(-13, -50, 3, 50)
  .fill(0x5c4935)
  .poly([-10, -49, 15, -42, -10, -34], true)
  .fill(0xb44f3e)
  .stroke({ color: 0x493a2d, width: 1.5 })

const SUPPLY_BOXES_CONTEXT = new GraphicsContext()
  .rect(-18, -19, 22, 19)
  .fill(0x8d7048)
  .stroke({ color: 0x493a2d, width: 2 })
  .rect(1, -13, 18, 13)
  .fill(0xaa8755)
  .stroke({ color: 0x493a2d, width: 2 })
  .moveTo(-18, -10)
  .lineTo(4, -10)
  .stroke({ color: 0x5c4935, width: 1 })

const DURABILITY_BACKGROUND_CONTEXT = new GraphicsContext()
  .rect(0, 0, METER_WIDTH, METER_HEIGHT)
  .fill(0x4e4038)
  .stroke({ color: 0x332f28, width: 1 })

const DURABILITY_FILL_CONTEXT = new GraphicsContext()
  .rect(0, 0, METER_WIDTH, METER_HEIGHT)
  .fill(0xd09a3e)

export class DefenseOutpostView {
  public readonly container = new Container({
    label: 'defense-outpost',
  })
  readonly #flag = new Graphics({
    context: FLAG_CONTEXT,
    label: 'outpost-flag',
  })
  readonly #supplyBoxes = new Graphics({
    context: SUPPLY_BOXES_CONTEXT,
    label: 'outpost-supply-boxes',
  })
  readonly #durabilityBackground = new Graphics({
    context: DURABILITY_BACKGROUND_CONTEXT,
    label: 'outpost-durability-background',
  })
  readonly #durabilityFill = new Graphics({
    context: DURABILITY_FILL_CONTEXT,
    label: 'outpost-durability-fill',
  })
  readonly #durabilityLabel = new Text({
    label: 'outpost-durability-label',
    text: '',
    style: {
      fill: 0x332f28,
      fontFamily: 'sans-serif',
      fontSize: 10,
      fontWeight: '800',
      stroke: { color: 0xf3ecd9, width: 3 },
    },
  })

  public constructor() {
    this.#durabilityLabel.anchor.set(0.5, 1)
    this.#durabilityLabel.y = -58
    this.#durabilityBackground.y = -56
    this.#durabilityFill.y = -56
    this.container.addChild(
      this.#flag,
      this.#supplyBoxes,
      this.#durabilityBackground,
      this.#durabilityFill,
      this.#durabilityLabel,
    )
  }

  public sync(
    outpost: DefenseOutpostState,
    positionX: number,
    baselineY: number,
    pixelWidth: number,
  ): void {
    const meterScale = pixelWidth / METER_WIDTH
    const durabilityRatio = Math.min(
      1,
      Math.max(
        0,
        outpost.maximumDurability > 0
          ? outpost.currentDurability
            / outpost.maximumDurability
          : 0,
      ),
    )

    this.container.position.set(positionX, baselineY)
    this.#durabilityBackground.x = -pixelWidth / 2
    this.#durabilityFill.x = -pixelWidth / 2
    this.#durabilityBackground.scale.x = meterScale
    this.#durabilityFill.scale.x = meterScale * durabilityRatio
    const label = `據點 ${outpost.currentDurability}`
      + `／${outpost.maximumDurability}`

    if (this.#durabilityLabel.text !== label) {
      this.#durabilityLabel.text = label
    }
  }

  public destroy(): void {
    this.container.removeFromParent()
    this.container.destroy({ children: true })
  }
}
