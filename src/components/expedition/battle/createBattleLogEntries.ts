import {
  ACTIVE_SKILL_DEFINITIONS,
} from '../../../configs/combat/activeSkills.ts'
import {
  BASIC_ATTACKS,
} from '../../../configs/combat/basicAttacks.ts'
import {
  PASSIVE_ABILITY_DEFINITIONS,
} from '../../../configs/combat/passiveAbilities.ts'
import type {
  BattleEvent,
  CombatEffectSource,
} from '../../../service/combat/battle/combatTypes.ts'
import type {
  BattleHudCombatant,
  BattleLogEntry,
} from './battleHudPresentation.ts'

interface CreateBattleLogEntriesInput {
  readonly combatants: readonly BattleHudCombatant[]
  readonly events: readonly BattleEvent[]
  readonly startingSequence: number
}

function getCombatantLabel(
  combatantId: string,
  combatantsById: ReadonlyMap<string, BattleHudCombatant>,
): string {
  const combatant = combatantsById.get(combatantId)

  if (!combatant) {
    return `未知單位（${combatantId}）`
  }

  return `${combatant.teamId === 'player' ? '我方' : '敵方'}`
    + combatant.displayName
}

function getEffectLabel(source: CombatEffectSource): string {
  switch (source.type) {
    case 'basic_attack': {
      const attack = BASIC_ATTACKS.find(
        ({ id }) => id === source.basicAttackId,
      )

      return `普攻「${attack?.displayName ?? source.basicAttackId}」`
    }
    case 'active_skill': {
      const skill = ACTIVE_SKILL_DEFINITIONS.find(
        ({ id }) => id === source.activeSkillId,
      )

      return `技能「${skill?.displayName ?? source.activeSkillId}」`
    }
    case 'passive_ability': {
      const passive = PASSIVE_ABILITY_DEFINITIONS.find(
        ({ id }) => id === source.passiveAbilityId,
      )

      return `被動「${passive?.displayName ?? source.passiveAbilityId}」`
    }
    case 'system':
      return `效果「${source.sourceId}」`
  }
}

function formatAmount(amount: number): number {
  return Math.max(0, Math.round(amount))
}

function createSystemEntry(
  sequence: number,
  text: string,
): BattleLogEntry {
  return {
    id: `battle-log:${sequence}`,
    isLethal: false,
    kind: 'system',
    text,
  }
}

export function createBattleLogEntries({
  combatants,
  events,
  startingSequence,
}: CreateBattleLogEntriesInput): readonly BattleLogEntry[] {
  const combatantsById = new Map(
    combatants.map((combatant) => [
      combatant.instanceId,
      combatant,
    ]),
  )
  const entries: BattleLogEntry[] = []
  let sequence = startingSequence

  for (const event of events) {
    if (event.type === 'wave_started') {
      entries.push(createSystemEntry(
        sequence,
        `第 ${event.waveNumber}／${event.totalWaves} 波開始。`,
      ))
      sequence += 1
      continue
    }

    if (event.type === 'outpost_attack_started') {
      entries.push(createSystemEntry(
        sequence,
        `${getCombatantLabel(event.attackerId, combatantsById)}`
        + '開始攻擊據點。',
      ))
      sequence += 1
      continue
    }

    if (event.type === 'outpost_attack_cancelled') {
      entries.push(createSystemEntry(
        sequence,
        `${getCombatantLabel(event.attackerId, combatantsById)}`
        + '中止據點攻擊。',
      ))
      sequence += 1
      continue
    }

    if (event.type === 'outpost_damaged') {
      entries.push(createSystemEntry(
        sequence,
        `${getCombatantLabel(event.attackerId, combatantsById)}`
        + `使據點耐久減少 ${formatAmount(event.damage)}，`
        + `剩餘 ${formatAmount(event.remainingDurability)}。`,
      ))
      sequence += 1
      continue
    }

    if (event.type === 'outpost_attack_completed') {
      entries.push(createSystemEntry(
        sequence,
        `${getCombatantLabel(event.attackerId, combatantsById)}`
        + '完成據點攻擊。',
      ))
      sequence += 1
      continue
    }

    if (event.type === 'damage') {
      const healthDamage = formatAmount(
        event.actualHealthDamage,
      )
      const shieldAbsorbed = formatAmount(
        event.shieldAbsorbed,
      )

      if (healthDamage <= 0 && shieldAbsorbed <= 0) {
        continue
      }

      const source = getCombatantLabel(
        event.sourceId,
        combatantsById,
      )
      const target = getCombatantLabel(
        event.targetId,
        combatantsById,
      )
      const effect = getEffectLabel(event.damageSource)
      let text: string

      if (healthDamage <= 0) {
        text = `${source}使用${effect}，`
          + `${target}的護盾吸收 ${shieldAbsorbed} 點傷害。`
      } else {
        const damageDescription = event.defeated
          ? `${healthDamage} 點致死傷害`
          : `${healthDamage} 點傷害`
        const shieldDescription =
          shieldAbsorbed > 0
            ? `（護盾吸收 ${shieldAbsorbed}）`
            : ''
        const lethalDescription =
          event.defeated ? '【致死】' : ''

        text = `${source}使用${effect}，對${target}造成 `
          + `${damageDescription}${shieldDescription}。`
          + lethalDescription
      }

      entries.push({
        id: `battle-log:${sequence}`,
        isLethal: event.defeated,
        kind: 'damage',
        text,
      })
      sequence += 1
      continue
    }

    if (event.type === 'healing') {
      entries.push({
        id: `battle-log:${sequence}`,
        isLethal: false,
        kind: 'healing',
        text:
          `${getCombatantLabel(event.sourceId, combatantsById)}`
          + `使用${getEffectLabel(event.effectSource)}，使`
          + `${getCombatantLabel(event.targetId, combatantsById)}`
          + `恢復 ${formatAmount(event.amount)} 點生命。`,
      })
      sequence += 1
      continue
    }

    if (event.type === 'shield_applied') {
      entries.push({
        id: `battle-log:${sequence}`,
        isLethal: false,
        kind: 'shield',
        text:
          `${getCombatantLabel(event.sourceId, combatantsById)}`
          + `使用${getEffectLabel(event.effectSource)}，使`
          + `${getCombatantLabel(event.targetId, combatantsById)}`
          + `獲得 ${formatAmount(event.amount)} 點護盾。`,
      })
      sequence += 1
    }
  }

  return entries
}
