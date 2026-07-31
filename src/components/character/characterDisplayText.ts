import type {
  ActiveSkillEffectCondition,
  ActiveSkillEffectDefinition,
  ResolvedActiveSkillConfig,
} from '../../configs/combat/activeSkills.ts'
import type {
  BasicAttackConfig,
} from '../../configs/combat/basicAttacks.ts'
import {
  BATTLE_CONFIG,
} from '../../configs/combat/battleConfig.ts'
export {
  formatPassiveAbility,
  formatPassiveAbilityLevelChange,
} from './passiveAbilityDisplayText.ts'

function formatPercentage(ratio: number): string {
  return `${Math.round(ratio * 100)}%`
}

function formatWorldUnits(value: number): string {
  return new Intl.NumberFormat('zh-TW', {
    maximumFractionDigits: 2,
  }).format(value)
}

export function formatBasicAttack(
  basicAttack: BasicAttackConfig,
): string {
  const deliveryLabel =
    basicAttack.delivery === 'melee' ? '近戰單體' : '遠程單體'
  const battlefieldWidth =
    BATTLE_CONFIG.battlefieldMaximumX
    - BATTLE_CONFIG.battlefieldMinimumX
  const range = battlefieldWidth * basicAttack.rangeRatio

  return `${deliveryLabel}｜${formatPercentage(basicAttack.damageMultiplier)} 傷害｜射程 ${formatWorldUnits(range)}`
}

export function formatActiveSkill(
  activeSkill: ResolvedActiveSkillConfig,
): string {
  const hasMoveToTarget = activeSkill.effects.some(
    ({ type }) => type === 'move_source_to_target',
  )
  const visibleEffects = activeSkill.effects.filter(
    ({ type }) => type !== 'move_source_to_target',
  )
  const targetsMostEnemiesInArea =
    activeSkill.targeting.priority === 'most_enemies_in_area'
  const effectDescriptions = visibleEffects
    .map((effect) => {
      const effectDescription =
        formatActiveSkillEffectWithCondition(effect)

      return targetsMostEnemiesInArea
        ? effectDescription.replace(/^對目標點/, '對')
        : effectDescription
    })
  const lastEffect = visibleEffects.at(-1)
  const description = effectDescriptions.length === 2
    && visibleEffects[0]?.type === 'damage'
    ? `${effectDescriptions[0]}，並${effectDescriptions[1]}`
    : lastEffect?.type === 'forced_displacement'
      && lastEffect.direction === 'away_from_source'
      && effectDescriptions.length > 1
      ? `${effectDescriptions.slice(0, -1).join('；')}，並${effectDescriptions.at(-1)}`
      : effectDescriptions.join('；')
  const hasAreaEffect = activeSkill.effects.some(
    ({ target }) =>
      target.type === 'nearby_enemies'
      || target.type === 'nearby_allies',
  )
  const targetIntro =
    activeSkill.targeting.priority === 'lowest_health_ally'
      ? `治療${activeSkill.targeting.maximumTargetHealthRatio === undefined
        ? ''
        : `生命低於 ${formatPercentage(activeSkill.targeting.maximumTargetHealthRatio)} 的`}最低血量友軍，`
      : activeSkill.targeting.priority === 'nearest_enemy'
        && !hasAreaEffect
        ? hasMoveToTarget
          ? '衝向最近敵人，'
          : visibleEffects.length === 1
            && visibleEffects[0]?.type === 'damage'
            ? activeSkill.targeting.castRangeRatio <= 0.1
              ? '近距離刺擊最近敵人，'
              : '攻擊最近敵人，'
            : ''
        : targetsMostEnemiesInArea
          ? '轟炸敵人最密集處，'
          : ''

  return `${targetIntro}${description}。`
}

function formatActiveSkillEffectWithCondition(
  effect: ActiveSkillEffectDefinition,
): string {
  const condition = formatActiveSkillCondition(effect)
  const description = formatActiveSkillEffect(effect)

  return condition
    ? `${condition}，${description}`
    : description
}

export function formatActiveSkillLevelChange(
  previous: ResolvedActiveSkillConfig,
  current: ResolvedActiveSkillConfig,
): string {
  const changes: string[] = []

  if (previous.cooldownSeconds !== current.cooldownSeconds) {
    changes.push(`冷卻改為 ${current.cooldownSeconds} 秒`)
  }

  if (previous.castSeconds !== current.castSeconds) {
    changes.push(`讀條改為 ${current.castSeconds} 秒`)
  }

  if (
    previous.targeting.castRangeRatio
    !== current.targeting.castRangeRatio
  ) {
    const battlefieldWidth =
      BATTLE_CONFIG.battlefieldMaximumX
      - BATTLE_CONFIG.battlefieldMinimumX
    changes.push(
      `射程改為 ${formatWorldUnits(
        battlefieldWidth * current.targeting.castRangeRatio,
      )}`,
    )
  }

  const changedEffects = current.effects.flatMap((effect) => {
    const previousEffect = previous.effects.find(
      ({ effectId }) => effectId === effect.effectId,
    )

    if (JSON.stringify(previousEffect) === JSON.stringify(effect)) {
      return []
    }

    if (
      previousEffect?.type === 'forced_displacement'
      && effect.type === 'forced_displacement'
      && effect.direction === 'away_from_source'
      && previousEffect.distance !== effect.distance
    ) {
      return ['擊退距離提高']
    }

    return [formatActiveSkillEffectWithCondition(effect)]
  })

  changes.push(...changedEffects)

  return changes.length > 0
    ? `${changes.join('；')}。`
    : '沒有額外效果變化。'
}

const STATUS_LABELS: Readonly<Record<string, string>> = {
  arc_paralysis: '麻痺',
  emergency_regeneration: '持續治療',
  emergency_rescue_shield: '救援護盾',
  expose: '破綻',
  expose_counter_slow: '反擊減速',
  expose_parry: '招架',
  fireball_burn: '燃燒',
  fireball_slow: '火球減速',
  gale_slow: '疾風減速',
  knife_poison: '刀毒',
  latent_poison_countdown: '伏毒倒數',
  rally_attack: '集結',
  shield_bash_guardian_reduction: '守護減傷',
  shield_bash_shield: '護盾',
  stun: '暈眩',
  tailwind: '順風',
  whirlwind_guard: '旋風防護',
  whirlwind_slow: '旋風減速',
}

function formatStatusLabel(statusId: string): string {
  return STATUS_LABELS[statusId] ?? '此效果'
}

function formatActiveSkillCondition(
  effect: ActiveSkillEffectDefinition,
): string {
  const { condition } = effect

  if (!condition) {
    switch (effect.trigger) {
      case 'target_defeated':
        return '擊殺目標時'
      case 'source_hit_by_basic':
        return '受到普通攻擊時'
      case 'status_expired':
        return `${formatStatusLabel(effect.triggerStatusId ?? '')}結束時`
      case 'status_reaches_max_stacks':
        return `${formatStatusLabel(effect.triggerStatusId ?? '')}疊滿時`
      default:
        return ''
    }
  }

  return formatEffectCondition(condition)
}

function formatEffectCondition(
  condition: ActiveSkillEffectCondition,
): string {
  switch (condition.type) {
    case 'target_health_ratio_below':
    case 'target_initial_health_ratio_below':
      return `目標生命低於 ${formatPercentage(condition.ratio)} 時`
    case 'target_missing_health_ratio_at_least':
      return `目標已失去至少 ${formatPercentage(condition.ratio)} 生命時`
    case 'hit_count_at_least':
      return `命中至少 ${condition.count} 名敵人時`
    case 'hit_count_below':
      return `命中少於 ${condition.count} 名敵人時`
    case 'target_status_category_count_at_least':
    case 'target_initial_status_category_count_at_least':
      return `目標有至少 ${condition.count} 類負面狀態時`
    case 'actual_health_damage_greater_than':
      return `造成超過 ${condition.amount} 生命傷害時`
    case 'target_status_exists':
      return `目標有${formatStatusLabel(condition.statusId)}時`
    case 'target_status_missing':
      return `目標沒有${formatStatusLabel(condition.statusId)}時`
    case 'target_status_stacks_at_least':
    case 'target_initial_status_stacks_at_least':
      return `目標有至少 ${condition.stacks} 層${formatStatusLabel(condition.statusId)}時`
    case 'source_status_exists':
    case 'source_initial_status_exists':
      return `自身有${formatStatusLabel(condition.statusId)}時`
    case 'source_status_missing':
      return `自身沒有${formatStatusLabel(condition.statusId)}時`
    case 'source_status_stacks_at_least':
    case 'source_snapshot_status_stacks_at_least':
      return `自身有至少 ${condition.stacks} 層${formatStatusLabel(condition.statusId)}時`
    case 'all':
    case 'any':
      return condition.conditions
        .map(formatEffectCondition)
        .join(condition.type === 'all' ? '且' : '或')
  }
}

function formatActiveSkillEffect(
  effect: ActiveSkillEffectDefinition,
): string {
  switch (effect.type) {
    case 'damage': {
      const scalingDescriptions = effect.scalings
        ?.filter(({ type }) => type !== 'target_order')
        .map((scaling) => {
          switch (scaling.type) {
            case 'target_missing_health':
              return `隨目標已失生命提高，最多額外 ${formatPercentage(scaling.maximumAdditionalMultiplier)}`
            case 'target_status_stacks':
              return `每層${formatStatusLabel(scaling.statusId)}額外 ${formatPercentage(scaling.multiplierPerStack)}`
            case 'hit_count':
              return `每次命中提高 ${formatPercentage(scaling.multiplierPerHit)}，最多計 ${scaling.maximumHits} 次`
            case 'missing_hit_count':
              return `每少命中 1 個預期目標，額外 ${formatPercentage(scaling.multiplierPerMissing * effect.damageMultiplier)}`
            case 'source_snapshot_status_threshold':
              if (Math.abs(scaling.multiplier - 1) < 0.000_001) {
                return ''
              }

              return `自身有 ${scaling.minimumStacks} 層${formatStatusLabel(scaling.statusId)}時，傷害變為 ${formatPercentage(effect.damageMultiplier * scaling.multiplier)}`
            case 'distance_to_impact':
              return `爆心半徑 ${scaling.radius} 內傷害變為 ${formatPercentage(effect.damageMultiplier * scaling.multiplier)}`
            case 'target_status_categories':
              return `每類負面狀態額外 ${formatPercentage(scaling.multiplierPerCategory)}，最多 ${scaling.maximumCategories} 類`
            case 'target_order':
              return ''
          }
        })
        .filter(Boolean) ?? []
      const scalingSuffix = scalingDescriptions.length > 0
        ? `（${scalingDescriptions.join('；')}）`
        : ''

      if (
        effect.target.type === 'nearby_enemies'
        || effect.target.type === 'nearby_allies'
      ) {
        const centerLabel =
          effect.target.center === 'source' ? '自身' : '目標點'

        return `對${centerLabel}半徑 ${effect.target.radius} 內所有敵人造成 ${formatPercentage(effect.damageMultiplier)} 傷害${scalingSuffix}`
      }

      if (effect.target.type === 'chain_enemies') {
        const orderScaling = effect.scalings?.find(
          ({ type }) => type === 'target_order',
        )

        if (orderScaling?.type === 'target_order') {
          if (orderScaling.multipliers.length === 1) {
            return `連鎖附近 1 名敵人造成 ${formatPercentage(orderScaling.multipliers[0] ?? 0)} 傷害`
          }

          return `連鎖附近 ${orderScaling.multipliers.length} 名敵人，依序造成 ${orderScaling.multipliers.map(formatPercentage).join('、')} 傷害`
        }
      }

      if (
        effect.target.type
        === 'enemies_between_source_and_selected_target'
      ) {
        return `對衝刺路徑上的敵人造成 ${formatPercentage(effect.damageMultiplier)} 傷害${scalingSuffix}`
      }

      return `造成 ${formatPercentage(effect.damageMultiplier)} 攻擊傷害${scalingSuffix}`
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
      ) {
        const attributeLabel = {
          attack: '攻擊',
          defense: '防禦',
          attacks_per_second: '普通攻擊速度',
          movement_speed: '移動速度',
          damage_dealt: '造成傷害',
          damage_taken: '受到傷害',
          basic_attack_damage_dealt: '普通攻擊傷害',
          basic_attack_damage_taken: '受到的普通攻擊傷害',
        }[payload.attribute]
        const direction = payload.ratio < 0 ? '降低' : '提高'

        return `${attributeLabel}${direction} ${formatPercentage(Math.abs(payload.ratio))}，持續 ${effect.status.durationSeconds} 秒`
      }

      if (payload.type === 'periodic_damage') {
        const interval = payload.intervalSeconds === 1
          ? '每秒'
          : `每 ${payload.intervalSeconds} 秒`

        return `疊 1 層${formatStatusLabel(effect.status.statusId)}（${interval}造成 ${formatPercentage(payload.damageMultiplierPerTick)} 傷害，持續 ${effect.status.durationSeconds} 秒，最多 ${effect.status.maximumStacks} 層）`
      }

      if (payload.type === 'periodic_heal') {
        return `每 ${payload.intervalSeconds} 秒回復 ${formatPercentage(payload.healingMultiplierPerTick)} 攻擊力生命，持續 ${effect.status.durationSeconds} 秒`
      }

      if (payload.type === 'shield') {
        const attributeLabel =
          payload.scalingAttribute === 'attack' ? '攻擊力' : '防禦力'
        const lethalProtection = payload.lethalProtectionId
          ? '，期間首次致命傷保留 1 點生命'
          : ''

        return `獲得 ${formatPercentage(payload.amountMultiplier)} ${attributeLabel}護盾，持續 ${effect.status.durationSeconds} 秒${lethalProtection}`
      }

      if (payload.type === 'cooperative_mark') {
        return `附加 ${effect.status.maximumStacks} 層協作標記，每名不同隊友命中時消耗 1 層並追加 ${formatPercentage(payload.damageMultiplierPerCharge)} 傷害，持續 ${effect.status.durationSeconds} 秒`
      }

      return `疊 1 層${formatStatusLabel(effect.status.statusId)}，持續 ${effect.status.durationSeconds} 秒，最多 ${effect.status.maximumStacks} 層`
    }
    case 'forced_displacement':
      return effect.direction === 'away_from_source'
        ? '造成擊退'
        : `拉近 ${effect.distance} 單位`
    case 'heal':
      return `回復 ${formatPercentage(effect.amountMultiplier)} 攻擊力生命`
    case 'heal_from_damage':
      return `回復實際生命傷害的 ${formatPercentage(effect.actualHealthDamageRatio)}，最多為 ${formatPercentage(effect.maximumSourceAttackMultiplier)} 攻擊力生命`
    case 'refund_active_skill_cooldown':
      return effect.refund.type === 'seconds'
        ? `返還 ${effect.refund.seconds} 秒冷卻`
        : `返還 ${formatPercentage(effect.refund.ratio)} 冷卻`
    case 'move_source_to_target':
      return '移動至目標面前'
    case 'remove_status':
      return `移除${formatStatusLabel(effect.statusId)}`
    case 'launch_projectile':
      return '發射追擊投射物'
    case 'create_damage_area':
      return `留下半徑 ${effect.radius} 的區域，每 ${effect.intervalSeconds} 秒造成 ${formatPercentage(effect.damageMultiplierPerTick)} 傷害，持續 ${effect.durationSeconds} 秒`
    case 'consume_statuses_for_damage':
      return `消耗${formatStatusLabel(effect.statusId)}，每層造成 ${formatPercentage(effect.damageMultiplierPerSnapshotStack)} 傷害`
    case 'transfer_statuses':
      return `將最多 ${effect.maximumStacksToTransfer} 層${formatStatusLabel(effect.statusId)}轉移至附近敵人，最多延續 ${effect.maximumTransfers} 次`
    case 'extend_status_durations':
      return `使剩餘時間最短的 ${effect.maximumStatuses} 個可延長負面狀態增加 ${effect.seconds} 秒`
  }
}
