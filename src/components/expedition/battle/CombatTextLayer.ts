import {
  BitmapFont,
  Container,
} from 'pixi.js'
import type {
  CombatFeedbackConfig,
} from '../../../configs/combat/combatFeedback.ts'
import type {
  BattleDamageEvent,
} from '../../../service/combat/battle/combatTypes.ts'
import {
  resolveCombatTextPresentation,
} from './combatTextPresentation.ts'
import {
  decideCombatTextAdmission,
  findCombatTextMergeIndex,
  getCombatTextSlotIndex,
} from './combatTextAdmission.ts'
import {
  CombatTextView,
} from './CombatTextView.ts'

export interface CombatTextAnchor {
  readonly x: number
  readonly y: number
}

let installedBitmapFontName: string | null = null

function installBitmapFont(
  config: CombatFeedbackConfig,
): void {
  if (installedBitmapFontName === config.font.bitmapFontName) {
    return
  }

  BitmapFont.install({
    name: config.font.bitmapFontName,
    style: {
      fontFamily: config.font.family,
      fontSize: config.font.atlasFontSize,
      fontWeight: config.font.weight,
      fill: 0xffffff,
      stroke: {
        color: config.font.strokeColor,
        width: config.font.strokeWidth,
      },
    },
    chars: config.font.characters,
    resolution: config.font.resolution,
    padding: config.font.padding,
  })
  installedBitmapFontName = config.font.bitmapFontName
}

function getSourceKey(event: BattleDamageEvent): string {
  switch (event.damageSource.type) {
    case 'basic_attack':
      return `basic:${event.damageSource.basicAttackId}`
    case 'active_skill':
      return `active:${event.damageSource.activeSkillId}`
    case 'passive_ability':
      return `passive:${event.damageSource.passiveAbilityId}`
    case 'system':
      return `system:${event.damageSource.sourceId}`
  }
}

function getStableDirection(
  event: BattleDamageEvent,
  targetX: number,
  sourceX: number | null,
): -1 | 1 {
  if (sourceX !== null && sourceX !== targetX) {
    return sourceX < targetX ? 1 : -1
  }

  let hash = 0
  const stableKey = `${event.actionId}:${event.targetId}`

  for (const character of stableKey) {
    hash = (
      Math.imul(hash, 31) + character.charCodeAt(0)
    ) | 0
  }

  return (hash & 1) === 0 ? -1 : 1
}

export class CombatTextLayer {
  public readonly container = new Container({
    label: 'combat-text',
  })

  readonly #active: CombatTextView[] = []
  readonly #pool: CombatTextView[] = []
  readonly #config: CombatFeedbackConfig

  public constructor(
    config: CombatFeedbackConfig,
  ) {
    this.#config = config
    installBitmapFont(config)
  }

  #release(view: CombatTextView): void {
    view.release()
    const index = this.#active.indexOf(view)

    if (index >= 0) {
      this.#active.splice(index, 1)
    }

    this.#pool.push(view)
  }

  #acquire(): CombatTextView {
    const pooled = this.#pool.pop()

    if (pooled) {
      return pooled
    }

    const view = new CombatTextView(this.#config)

    this.container.addChild(view.text)
    return view
  }

  #getSlotIndex(targetId: string): number {
    return getCombatTextSlotIndex(
      this.#active,
      targetId,
      this.#config.limits.maximumPerTarget,
    )
  }

  #getSlotOffset(
    slotIndex: number,
  ): CombatTextAnchor {
    const horizontalDirection =
      slotIndex % 3 === 1 ? 1 : slotIndex % 3 === 2 ? -1 : 0
    const row = Math.ceil(slotIndex / 3)

    return {
      x:
        horizontalDirection
        * this.#config.layout.horizontalSlotOffsetPixels,
      y:
        -row * this.#config.layout.verticalSlotOffsetPixels,
    }
  }

  public update(elapsedSeconds: number): void {
    for (const view of [...this.#active]) {
      if (view.update(elapsedSeconds)) {
        this.#release(view)
      }
    }
  }

  public spawn(
    event: BattleDamageEvent,
    targetAnchor: CombatTextAnchor,
    sourceX: number | null,
    targetMaximumHealth: number,
  ): void {
    const sourceKey = getSourceKey(event)
    const isSustained =
      event.kind === 'periodic' || event.kind === 'area'
    const mergeIndex = findCombatTextMergeIndex(
      this.#active,
      event.targetId,
      sourceKey,
      isSustained,
      this.#config.sustained.mergeWindowSeconds,
    )
    const mergeTarget = mergeIndex === null
      ? undefined
      : this.#active[mergeIndex]

    if (mergeTarget) {
      mergeTarget.mergeDamage(event.finalDamage)
      return
    }

    const admission = decideCombatTextAdmission(
      this.#active,
      event,
      this.#config,
    )

    if (admission.type === 'drop') {
      return
    }

    if (admission.type === 'replace') {
      const replacement = this.#active[admission.index]

      if (!replacement) {
        return
      }

      this.#release(replacement)
    }

    const slotIndex = this.#getSlotIndex(event.targetId)
    const slotOffset = this.#getSlotOffset(slotIndex)
    const view = this.#acquire()
    const presentation = resolveCombatTextPresentation(
      event,
      targetMaximumHealth,
      this.#config,
    )

    view.reset(
      event,
      presentation,
      sourceKey,
      targetAnchor.x + slotOffset.x,
      targetAnchor.y
        + slotOffset.y
        - this.#config.layout.targetAnchorOffsetPixels,
      getStableDirection(event, targetAnchor.x, sourceX),
      slotIndex,
    )
    this.#active.push(view)
  }

  public destroy(): void {
    this.#active.length = 0
    this.#pool.length = 0
    this.container.removeFromParent()
    this.container.destroy({
      children: true,
    })
  }
}
