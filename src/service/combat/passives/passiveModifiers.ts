import type {
  PassiveAbilityReactionDefinition,
  PassiveDamageKind,
  ResolvedPassiveAbilityConfig,
} from '../../../configs/combat/passiveAbilities.ts'
import type {
  CharacterStats,
} from '../../character/characterTypes.ts'

type ConditionalDamageModifier = {
  readonly damageKinds: readonly PassiveDamageKind[]
  readonly multiplier: number
  readonly targetHealthRatioBelow: number
}

export interface PassiveCombatProfile {
  readonly statMultipliers: {
    readonly maxHealth: number
    readonly defense: number
    readonly attacksPerSecond: number
    readonly movementSpeed: number
  }
  readonly activeSkillCooldownMultiplier: number
  readonly activeSkillDamageSnapshotMultiplier: number
  readonly activeSkillProgressFloor: number
  readonly receivedHealingMultiplier: number
  readonly conditionalDamageModifiers:
    readonly ConditionalDamageModifier[]
  readonly reactions: readonly {
    readonly passiveAbilityId: string
    readonly effect: PassiveAbilityReactionDefinition
  }[]
}

export function createPassiveCombatProfile(
  passiveAbilities:
    readonly ResolvedPassiveAbilityConfig[],
): PassiveCombatProfile {
  let maxHealth = 1
  let defense = 1
  let attacksPerSecond = 1
  let movementSpeed = 1
  let activeSkillCooldownMultiplier = 1
  let activeSkillDamageSnapshotMultiplier = 1
  let activeSkillProgressFloor = 0
  let receivedHealingMultiplier = 1
  const conditionalDamageModifiers:
    ConditionalDamageModifier[] = []
  const reactions: PassiveCombatProfile['reactions'][number][] =
    []

  for (const passiveAbility of passiveAbilities) {
    for (const effect of passiveAbility.effects) {
      switch (effect.type) {
        case 'stat_multiplier':
          switch (effect.attribute) {
            case 'max_health':
              maxHealth *= effect.multiplier
              break
            case 'defense':
              defense *= effect.multiplier
              break
            case 'attacks_per_second':
              attacksPerSecond *= effect.multiplier
              break
            case 'movement_speed':
              movementSpeed *= effect.multiplier
              break
          }
          break
        case 'active_skill_cooldown_multiplier':
          activeSkillCooldownMultiplier *= effect.multiplier
          break
        case 'active_skill_damage_multiplier':
          activeSkillDamageSnapshotMultiplier *= effect.multiplier
          break
        case 'active_skill_progress_floor':
          activeSkillProgressFloor = Math.max(
            activeSkillProgressFloor,
            effect.ratio,
          )
          break
        case 'received_healing_multiplier':
          receivedHealingMultiplier *= effect.multiplier
          break
        case 'damage_multiplier':
          conditionalDamageModifiers.push({
            damageKinds: [...effect.damageKinds],
            multiplier: effect.multiplier,
            targetHealthRatioBelow: effect.condition.ratio,
          })
          break
        case 'reaction':
          reactions.push({
            passiveAbilityId: passiveAbility.id,
            effect,
          })
          break
      }
    }
  }

  return {
    statMultipliers: {
      maxHealth,
      defense,
      attacksPerSecond,
      movementSpeed,
    },
    activeSkillCooldownMultiplier,
    activeSkillDamageSnapshotMultiplier,
    activeSkillProgressFloor,
    receivedHealingMultiplier,
    conditionalDamageModifiers,
    reactions,
  }
}

export function applyPassiveStatModifiers(
  stats: CharacterStats,
  profile: PassiveCombatProfile,
): CharacterStats {
  return {
    health:
      stats.health * profile.statMultipliers.maxHealth,
    attack: stats.attack,
    defense:
      stats.defense * profile.statMultipliers.defense,
    attacksPerSecond:
      stats.attacksPerSecond
      * profile.statMultipliers.attacksPerSecond,
    movementSpeed:
      stats.movementSpeed
      * profile.statMultipliers.movementSpeed,
  }
}

export function getActiveSkillDamageSnapshotMultiplier(
  profile: PassiveCombatProfile,
): number {
  return profile.activeSkillDamageSnapshotMultiplier
}

export function getConditionalPassiveDamageMultiplier(
  profile: PassiveCombatProfile,
  damageKind: PassiveDamageKind,
  targetHealthRatio: number,
): number {
  return profile.conditionalDamageModifiers.reduce(
    (multiplier, modifier) =>
      modifier.damageKinds.includes(damageKind)
      && targetHealthRatio
        < modifier.targetHealthRatioBelow
        ? multiplier * modifier.multiplier
        : multiplier,
    1,
  )
}
