import {
  Graphics,
  GraphicsContext,
} from 'pixi.js'
import type {
  BattleProjectile,
} from '../../../service/combat/battle/combatTypes.ts'

const PROJECTILE_CONTEXT = new GraphicsContext()
  .circle(0, 0, 4)
  .fill(0xffd166)
  .stroke({
    color: 0x5d4835,
    width: 1,
  })

export class ProjectileView {
  public readonly graphic: Graphics

  public constructor(projectile: BattleProjectile) {
    this.graphic = new Graphics({
      context: PROJECTILE_CONTEXT,
      label: `projectile-${projectile.id}`,
    })
    const activeSkillEffects =
      projectile.payload.type === 'active_skill'
        ? projectile.payload.resolvedSkill.effects
        : []
    const hasAreaDamage = activeSkillEffects.some(
      (effect) =>
        effect.type === 'damage'
        && effect.target.type === 'nearby_enemies',
    )
    const hasForcedDisplacement = activeSkillEffects.some(
      ({ type }) => type === 'forced_displacement',
    )

    this.graphic.tint = hasAreaDamage
      ? 0xff714b
      : hasForcedDisplacement
        ? 0x91d7ff
        : 0xffe08a
  }

  public sync(positionX: number, positionY: number): void {
    this.graphic.position.set(positionX, positionY)
  }

  public destroy(): void {
    this.graphic.removeFromParent()
    this.graphic.destroy({
      context: false,
    })
  }
}
