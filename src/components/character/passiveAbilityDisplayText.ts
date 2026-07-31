import type {
  PassiveAbilityEffectDefinition,
  PassiveAbilityReactionDefinition,
  ResolvedPassiveAbilityConfig,
} from '../../configs/combat/passiveAbilities.ts'
import type {
  StatusDefinition,
} from '../../configs/combat/statuses.ts'

function formatPercentage(ratio: number): string {
  return `${Math.round(ratio * 100)}%`
}

function formatIncrease(multiplier: number): string {
  return `${Math.round((multiplier - 1) * 100)}%`
}

function formatPassiveStatMultiplier(
  effect: Extract<
    PassiveAbilityEffectDefinition,
    { readonly type: 'stat_multiplier' }
  >,
): string {
  const attributeLabel = {
    max_health: '最大生命',
    defense: '防禦力',
    attacks_per_second: '普通攻擊速度',
    movement_speed: '移動速度',
  }[effect.attribute]

  return `${attributeLabel}提高 ${formatIncrease(effect.multiplier)}`
}

function formatPassiveStatus(
  status: StatusDefinition,
): string {
  const { payload } = status

  if (payload.type === 'shield') {
    const attributeLabel =
      payload.scalingAttribute === 'defense'
        ? '防禦力'
        : '攻擊力'

    return `相當於 ${formatPercentage(payload.amountMultiplier)} 自身${attributeLabel}的護盾，持續 ${status.durationSeconds} 秒`
  }

  if (
    payload.type === 'attribute_modifier'
    && payload.attribute === 'damage_taken'
    && payload.ratio < 0
  ) {
    return `受到的所有傷害降低 ${formatPercentage(-payload.ratio)}，持續 ${status.durationSeconds} 秒`
  }

  return `套用此效果，持續 ${status.durationSeconds} 秒`
}

function requireReactionAction<
  ActionType extends PassiveAbilityReactionDefinition[
    'actions'
  ][number]['type'],
>(
  effect: PassiveAbilityReactionDefinition,
  actionType: ActionType,
): Extract<
  PassiveAbilityReactionDefinition['actions'][number],
  { readonly type: ActionType }
> {
  const action = effect.actions.find(
    ({ type }) => type === actionType,
  )

  if (!action) {
    throw new Error(
      `Cannot format passive effect ${effect.effectId}: required ${actionType} action was not found`,
    )
  }

  return action as Extract<
    PassiveAbilityReactionDefinition['actions'][number],
    { readonly type: ActionType }
  >
}

function formatPassiveReaction(
  effect: PassiveAbilityReactionDefinition,
): readonly string[] {
  const { trigger } = effect

  switch (trigger.type) {
    case 'next_basic_attack_after_active_skill': {
      const action = requireReactionAction(effect, 'damage')

      return [
        `完成主動技能後，下一次普通攻擊額外造成 ${formatPercentage(action.attackMultiplier)} 攻擊力傷害`,
      ]
    }
    case 'every_nth_basic_attack': {
      const action = requireReactionAction(effect, 'damage')

      return [
        `每第 ${trigger.count} 次普通攻擊額外造成 ${formatPercentage(action.attackMultiplier)} 攻擊力傷害`,
      ]
    }
    case 'self_health_below_after_damage': {
      const action = requireReactionAction(
        effect,
        'heal_max_health_ratio',
      )

      return [
        `每場戰鬥首次因受到傷害而低於 ${formatPercentage(trigger.healthRatio)} 生命且仍存活時，回復 ${formatPercentage(action.maxHealthRatio)} 最大生命`,
      ]
    }
    case 'basic_attack_damage_received': {
      const action = requireReactionAction(
        effect,
        'apply_status',
      )

      return [
        `受到普通攻擊傷害後，${formatPassiveStatus(action.status)}`,
      ]
    }
    case 'autonomous_movement_distance_reached': {
      const action = requireReactionAction(
        effect,
        'apply_status',
      )

      return [
        `單次自主移動達 ${trigger.distance} 距離時，${formatPassiveStatus(action.status)}`,
      ]
    }
    case 'target_defeated': {
      const action = requireReactionAction(
        effect,
        'grant_active_skill_progress',
      )

      return [
        `擊殺敵人時獲得 ${formatPercentage(action.ratio)} 主動技能進度，每次行動最多觸發一次`,
      ]
    }
    case 'other_ally_health_below_after_damage': {
      const statusAction = effect.actions.find(
        ({ type }) => type === 'apply_status',
      )
      const progressAction = effect.actions.find(
        ({ type }) =>
          type === 'grant_active_skill_progress',
      )

      if (statusAction?.type === 'apply_status') {
        const { payload } = statusAction.status

        if (payload.type === 'shield') {
          const attributeLabel =
            payload.scalingAttribute === 'defense'
              ? '防禦力'
              : '攻擊力'

          return [
            `每場首次有其他隊友低於 ${formatPercentage(trigger.healthRatio)} 生命時，給予 ${formatPercentage(payload.amountMultiplier)} ${attributeLabel}護盾，持續 ${statusAction.status.durationSeconds} 秒`,
          ]
        }

        return [
          `每場首次有其他隊友低於 ${formatPercentage(trigger.healthRatio)} 生命時，${formatPassiveStatus(statusAction.status)}`,
        ]
      }

      if (
        progressAction?.type
          === 'grant_active_skill_progress'
      ) {
        return [
          `觸發時自身獲得 ${formatPercentage(progressAction.ratio)} 主動技能進度`,
        ]
      }

      throw new Error(
        `Cannot format passive effect ${effect.effectId}: required rescue action was not found`,
      )
    }
    case 'other_ally_forced_displacement': {
      const progressActions = effect.actions.flatMap(
        (action) =>
          action.type === 'grant_active_skill_progress'
            ? [action]
            : [],
      )
      const base = progressActions.find(
        (action) =>
          action.type === 'grant_active_skill_progress'
          && action.minimumMovedTargets === undefined,
      )
      const multi = progressActions.find(
        (action) =>
          action.type === 'grant_active_skill_progress'
          && action.minimumMovedTargets !== undefined,
      )

      if (
        base?.type !== 'grant_active_skill_progress'
        && multi?.type === 'grant_active_skill_progress'
      ) {
        return [
          `其他隊友同一次行動強制位移至少 ${multi.minimumMovedTargets} 名敵人時，額外獲得 ${formatPercentage(multi.ratio)} 主動技能進度`,
        ]
      }

      if (base?.type !== 'grant_active_skill_progress') {
        throw new Error(
          `Cannot format passive effect ${effect.effectId}: missing displacement progress`,
        )
      }

      const multiText = multi
        ? `，位移至少 ${multi.minimumMovedTargets} 名時再獲得 ${formatPercentage(multi.ratio)}`
        : ''

      return [
        `其他隊友強制位移敵人時獲得 ${formatPercentage(base.ratio)} 主動技能進度${multiText}，每 ${trigger.internalCooldownSeconds} 秒最多一次`,
      ]
    }
    case 'healing_threshold_crossed': {
      const action = requireReactionAction(
        effect,
        'apply_healing_ratio_shield',
      )

      return [
        `其他隊友的治療使生命由低於 ${formatPercentage(trigger.healthRatio)} 達到門檻時，獲得實際治療量 ${formatPercentage(action.healingRatio)} 的護盾，上限為 ${formatPercentage(action.maximumHealthRatio)} 最大生命，持續 ${action.durationSeconds} 秒`,
      ]
    }
  }
}

function formatPassiveEffect(
  effect: PassiveAbilityEffectDefinition,
): readonly string[] {
  switch (effect.type) {
    case 'active_skill_damage_multiplier':
      return [
        `主動技能傷害提高 ${formatIncrease(effect.multiplier)}`,
      ]
    case 'stat_multiplier':
      return [formatPassiveStatMultiplier(effect)]
    case 'active_skill_cooldown_multiplier':
      return [
        `主動技能冷卻縮短 ${formatPercentage(1 - effect.multiplier)}`,
      ]
    case 'damage_multiplier':
      return [
        `對生命低於 ${formatPercentage(effect.condition.ratio)} 的敵人傷害提高 ${formatIncrease(effect.multiplier)}`,
      ]
    case 'active_skill_progress_floor':
      return [
        `戰鬥開始與每次施放後，主動技能條從 ${formatPercentage(effect.ratio)} 開始`,
      ]
    case 'received_healing_multiplier':
      return [
        `受到的治療提高 ${formatIncrease(effect.multiplier)}`,
      ]
    case 'reaction':
      return formatPassiveReaction(effect)
  }
}

export function formatPassiveAbility(
  passiveAbility: ResolvedPassiveAbilityConfig,
): string {
  const effects = [...passiveAbility.effects].sort(
    (first, second) =>
      first.role === second.role
        ? 0
        : first.role === 'core'
          ? -1
          : 1,
  )
  const sentences = effects.flatMap(formatPassiveEffect)

  if (sentences.length > 2) {
    throw new Error(
      `Cannot format passive ability ${passiveAbility.id}: resolved description exceeds two sentences`,
    )
  }

  return sentences.map((sentence) => `${sentence}。`).join('')
}

export function formatPassiveAbilityLevelChange(
  previous: ResolvedPassiveAbilityConfig,
  current: ResolvedPassiveAbilityConfig,
): string {
  const changedEffects = current.effects.filter((effect) => {
    const previousEffect = previous.effects.find(
      ({ effectId }) => effectId === effect.effectId,
    )

    return JSON.stringify(previousEffect) !== JSON.stringify(effect)
  })

  if (changedEffects.length === 0) {
    return '沒有額外效果變化。'
  }

  return formatPassiveAbility({
    ...current,
    effects: changedEffects,
  })
}
