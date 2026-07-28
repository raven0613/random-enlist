import type {
  CombatFeedbackConfig,
} from '../../../configs/combat/combatFeedback.ts'
import type {
  BattleDamageEvent,
} from '../../../service/combat/battle/combatTypes.ts'

export interface CombatTextPresentation {
  readonly alpha: number
  readonly color: number
  readonly fontSize: number
  readonly isHeavy: boolean
}

function resolveSourceStyle(
  event: BattleDamageEvent,
  config: CombatFeedbackConfig,
): {
  readonly color: number
  readonly fontSize: number
} {
  switch (event.damageSource.type) {
    case 'basic_attack':
      return {
        color: config.colors.basicAttack,
        fontSize: config.fontSizes.basicAttack,
      }
    case 'active_skill':
      return {
        color:
          config.colors.activeSkills[
            event.damageSource.activeSkillId
          ]
          ?? config.colors.activeSkillFallback,
        fontSize: config.fontSizes.activeSkill,
      }
    case 'passive_ability':
      return {
        color:
          config.colors.passiveAbilities[
            event.damageSource.passiveAbilityId
          ]
          ?? config.colors.passiveAbilityFallback,
        fontSize: config.fontSizes.passiveAbility,
      }
    case 'system':
      return {
        color: config.colors.systemFallback,
        fontSize: config.fontSizes.system,
      }
  }
}

export function resolveCombatTextPresentation(
  event: BattleDamageEvent,
  targetMaximumHealth: number,
  config: CombatFeedbackConfig,
): CombatTextPresentation {
  const sourceStyle = resolveSourceStyle(event, config)
  const isSustained =
    event.kind === 'periodic' || event.kind === 'area'
  const isHeavy =
    targetMaximumHealth > 0
    && event.finalDamage / targetMaximumHealth
      >= config.heavyDamage.targetMaximumHealthRatio

  return {
    alpha:
      config.baseAlpha
      * (
        isSustained
          ? config.sustained.alphaMultiplier
          : 1
      ),
    color: sourceStyle.color,
    fontSize:
      sourceStyle.fontSize
      * (
        isSustained
          ? config.sustained.fontSizeMultiplier
          : 1
      )
      * (
        isHeavy
          ? config.heavyDamage.fontSizeMultiplier
          : 1
      ),
    isHeavy,
  }
}
