import type {
  ActiveSkillConfig,
} from '../../../configs/combat/activeSkills.ts'
import type {
  CombatantState,
  ControlEffect,
  ControlEffectType,
} from './combatTypes.ts'

export function hasControlEffect(
  controls: readonly ControlEffect[],
  type?: ControlEffectType,
): boolean {
  return controls.some(
    (control) => type === undefined || control.type === type,
  )
}

export function advanceControlEffects(
  controls: readonly ControlEffect[],
  elapsedSeconds: number,
): readonly ControlEffect[] {
  return controls.flatMap((control) => {
    const remainingSeconds =
      control.remainingSeconds - elapsedSeconds

    return remainingSeconds > Number.EPSILON
      ? [{
          ...control,
          remainingSeconds,
        }]
      : []
  })
}

export function removeSleepAfterDamage(
  controls: readonly ControlEffect[],
  finalDamage: number,
): readonly ControlEffect[] {
  if (finalDamage <= 0) {
    return controls
  }

  return controls.filter(({ type }) => type !== 'sleep')
}

export function applyControlEffect(
  combatant: CombatantState,
  control: ControlEffect,
  activeSkill: ActiveSkillConfig,
): CombatantState {
  const shouldResetSkill =
    activeSkill.controlAccumulation[control.type]
    === 'reset_and_pause'

  return {
    ...combatant,
    activeSkillProgress: shouldResetSkill
      ? 0
      : combatant.activeSkillProgress,
    controls: [...combatant.controls, control],
  }
}
