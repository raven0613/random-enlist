import type {
  ActiveSkillEffectDefinition,
  ResolvedActiveSkillConfig,
} from '../../configs/combat/activeSkills.ts'
import type {
  BasicAttackConfig,
} from '../../configs/combat/basicAttacks.ts'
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

export function formatBasicAttack(
  basicAttack: BasicAttackConfig,
): string {
  const deliveryLabel = basicAttack.delivery === 'melee' ? '近戰' : '遠程'

  return `${deliveryLabel} · ${formatPercentage(basicAttack.damageMultiplier)} 傷害 · 射程 ${formatPercentage(basicAttack.rangeRatio)} 戰場寬度`
}

export function formatActiveSkill(
  activeSkill: ResolvedActiveSkillConfig,
): string {
  return activeSkill.effects
    .filter(
      ({ trigger }) =>
        trigger === 'cast_complete'
        || trigger === 'projectile_hit',
    )
    .map(formatActiveSkillEffect)
    .join('，')
}

function formatActiveSkillEffect(
  effect: ActiveSkillEffectDefinition,
): string {
  switch (effect.type) {
    case 'damage': {
      if (
        effect.target.type === 'nearby_enemies'
        || effect.target.type === 'nearby_allies'
      ) {
        return `半徑 ${effect.target.radius} 內造成 ${formatPercentage(effect.damageMultiplier)} 傷害`
      }

      return `造成 ${formatPercentage(effect.damageMultiplier)} 攻擊傷害`
    }
    case 'heal_max_health_ratio':
      return `回復最低生命隊友 ${formatPercentage(effect.maxHealthRatio)} 最大生命`
    case 'apply_status': {
      const { payload } = effect.status

      if (payload.type === 'control') {
        return `${payload.controlType === 'stun' ? '暈眩' : '睡眠'} ${effect.status.durationSeconds} 秒`
      }

      if (
        payload.type === 'attribute_modifier'
        && payload.attribute === 'attack'
      ) {
        return `全隊攻擊提高 ${formatPercentage(payload.ratio)}，持續 ${effect.status.durationSeconds} 秒`
      }

      return `套用 ${effect.status.statusId}，持續 ${effect.status.durationSeconds} 秒`
    }
    case 'forced_displacement':
      return `${effect.direction === 'away_from_source' ? '擊退' : '拉近'} ${effect.distance} 單位`
    case 'heal':
      return `回復 ${formatPercentage(effect.amountMultiplier)} 攻擊力生命`
    case 'heal_from_damage':
      return `依實際生命傷害回復 ${formatPercentage(effect.actualHealthDamageRatio)}`
    case 'refund_active_skill_cooldown':
      return effect.refund.type === 'seconds'
        ? `返還 ${effect.refund.seconds} 秒冷卻`
        : `返還 ${formatPercentage(effect.refund.ratio)} 冷卻`
    case 'move_source_to_target':
      return '移動至目標面前'
    case 'remove_status':
      return `移除 ${effect.statusId}`
    case 'launch_projectile':
      return '發射追擊投射物'
    case 'create_damage_area':
      return `產生半徑 ${effect.radius} 的持續傷害區域`
    case 'consume_statuses_for_damage':
      return `消耗 ${effect.statusId} 結算傷害`
    case 'transfer_statuses':
      return `將 ${effect.statusId} 轉移至附近敵人`
  }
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

  return `套用 ${status.statusId}，持續 ${status.durationSeconds} 秒`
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
        return [
          `每場戰鬥首次有其他友軍因受到傷害而低於 ${formatPercentage(trigger.healthRatio)} 生命且仍存活時，給予其${formatPassiveStatus(statusAction.status)}`,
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
