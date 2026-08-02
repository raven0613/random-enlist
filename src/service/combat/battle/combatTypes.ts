import type {
  ActiveSkillBranch,
  ActiveSkillId,
  ResolvedActiveSkillConfig,
} from '../../../configs/combat/activeSkills.ts'
import type {
  BasicAttackId,
} from '../../../configs/combat/basicAttacks.ts'
import type {
  PassiveAbilityLoadout,
  PassiveDamageKind,
  ResolvedPassiveAbilityConfig,
} from '../../../configs/combat/passiveAbilities.ts'
import type {
  CharacterStats,
} from '../../character/characterTypes.ts'
import type {
  CharacterPortraitId,
} from '../../../configs/character/characterPortraits.ts'
import type {
  CharacterRarityId,
} from '../../../configs/character/characterRarities.ts'
import type {
  StatusInstance,
} from '../statuses/statusTypes.ts'
import type {
  PassiveCombatProfile,
} from '../passives/passiveModifiers.ts'
import type {
  PassiveRuntimeState,
} from '../passives/passiveRuntimeState.ts'
import type {
  MonsterDefenseProfile,
} from '../../../configs/combat/monsters.ts'

export type BattleTeamId = 'player' | 'enemy'
export type CombatantSide = 'left' | 'right'
export type CombatantFacing = 'left' | 'right'
export type BattlePhase = 'fighting' | 'settling' | 'finished'
export type BattleOutcome = 'player_victory' | 'player_defeat'
export type ProjectileInterception =
  | 'first_valid_unit'
  | 'ignore_intervening_units'
  | 'pierce_valid_units'

export interface BattleCombatantSetup {
  readonly instanceId: string
  readonly sourceId: string
  readonly displayName: string
  readonly portraitId: CharacterPortraitId | null
  readonly rarity: CharacterRarityId | null
  readonly teamId: BattleTeamId
  readonly side: CombatantSide
  readonly positionX: number
  readonly unitWidth: number
  readonly stats: CharacterStats
  readonly basicAttackId: BasicAttackId
  readonly activeSkillId: ActiveSkillId
  readonly activeSkillLevel: number
  readonly activeSkillBranch: ActiveSkillBranch | null
  readonly passiveAbilities: readonly PassiveAbilityLoadout[]
  readonly defenseProfile: MonsterDefenseProfile | null
}

export interface BattleWaveSetup {
  readonly id: string
  readonly arrivalTimeSeconds: number
  readonly combatants: readonly BattleCombatantSetup[]
}

export type BattleScenarioSetup =
  | {
      readonly type: 'arena'
    }
  | {
      readonly type: 'defense'
      readonly waves: readonly BattleWaveSetup[]
      readonly outpostMaximumDurability: number
    }

export interface BattleSetup {
  readonly encounterId: string
  readonly scenario: BattleScenarioSetup
  readonly teams: Readonly<
    Record<BattleTeamId, readonly BattleCombatantSetup[]>
  >
}

export interface CombatantState extends BattleCombatantSetup {
  readonly movementMinimumX: number
  readonly movementMaximumX: number
  readonly resolvedActiveSkill: ResolvedActiveSkillConfig
  readonly resolvedPassiveAbilities:
    readonly ResolvedPassiveAbilityConfig[]
  readonly passiveCombatProfile: PassiveCombatProfile
  readonly passiveRuntimeState: PassiveRuntimeState
  readonly currentHealth: number
  readonly basicAttackProgress: number
  readonly activeSkillProgress: number
  readonly targetId: string | null
  readonly persistentSkillTargetId: string | null
  readonly facing: CombatantFacing
  readonly statuses: readonly StatusInstance[]
  readonly consumedBattleMechanicIds: readonly string[]
  readonly currentAction: CombatAction | null
  readonly actionLockRemainingSeconds: number
  readonly naturalInterceptorId: string | null
  readonly tauntSourceId: string | null
  readonly firstAttackerId: string | null
  readonly hasEvaluatedFirstAttacker: boolean
  readonly remainingBreakthroughs: number
  readonly isAlive: boolean
}

export type CombatAction =
  | {
      readonly type: 'active_skill'
      readonly skillId: ActiveSkillId
      readonly targetId: string
      readonly remainingSeconds: number
    }
  | {
      readonly type: 'outpost_attack'
      readonly remainingSeconds: number
      readonly totalSeconds: number
    }

export interface CombatDamageResult {
  readonly actionId: string
  readonly sourceId: string
  readonly targetId: string
  readonly kind: PassiveDamageKind
  readonly damageSource?: CombatDamageSource
  readonly rawDamage: number
  readonly finalDamage: number
  readonly shieldAbsorbed: number
  readonly actualHealthDamage: number
  readonly defeated: boolean
}

export interface CombatDamageRequest {
  readonly actionId: string
  readonly sourceId: string
  readonly targetId: string
  readonly kind: PassiveDamageKind
  readonly damageSource?: CombatDamageSource
  readonly rawDamage: number
}

export type CombatEffectSource =
  | {
      readonly type: 'basic_attack'
      readonly basicAttackId: BasicAttackId
    }
  | {
      readonly type: 'active_skill'
      readonly activeSkillId: string
    }
  | {
      readonly type: 'passive_ability'
      readonly passiveAbilityId: string
    }
  | {
      readonly type: 'system'
      readonly sourceId: string
    }

export type CombatDamageSource = CombatEffectSource

export type BattleDamageEvent = CombatDamageResult & {
  readonly type: 'damage'
  readonly damage: number
  readonly damageSource: CombatDamageSource
}

export type ProjectilePayload =
  | {
      readonly type: 'basic_attack_damage'
      readonly actionId: string
      readonly basicAttackId: BasicAttackId
      readonly rawDamage: number
    }
  | {
      readonly type: 'active_skill'
      readonly actionId: string
      readonly castId: string
      readonly resolvedSkill: ResolvedActiveSkillConfig
      readonly selectedTargetId: string
      readonly simulationTimeSeconds: number
      readonly sourceAttackAttribute: number
      readonly sourceAttackPower: number
      readonly sourceDefensePower: number
      readonly sourceHealingPower: number
      readonly sourceStatusStacks?: Readonly<Record<string, number>>
      readonly projectileStage?: string
    }

interface BattleProjectileBase {
  readonly id: string
  readonly sourceId: string
  readonly sourceTeamId: BattleTeamId
  readonly targetId: string | null
  readonly positionX: number
  readonly direction: -1 | 1
  readonly speed: number
  readonly collisionWidth: number
  readonly maximumDistance: number
  readonly maximumLifetimeSeconds: number
  readonly travelledDistance: number
  readonly elapsedSeconds: number
  readonly payload: ProjectilePayload
}

export type BattleProjectile = BattleProjectileBase & (
  | {
      readonly interception:
        | 'first_valid_unit'
        | 'ignore_intervening_units'
    }
  | {
      readonly interception: 'pierce_valid_units'
      readonly maximumHits: number | null
      readonly hitTargetIds: readonly string[]
    }
)

export interface BattleAreaEffect {
  readonly id: string
  readonly actionId: string
  readonly damageSource?: CombatDamageSource
  readonly sourceId: string
  readonly sourceTeamId: BattleTeamId
  readonly positionX: number
  readonly radius: number
  readonly remainingSeconds: number
  readonly intervalSeconds: number
  readonly nextTickSeconds: number
  readonly rawDamagePerTick: number
}

export interface BattleState {
  readonly encounterId: string
  readonly scenario: BattleScenarioState
  readonly phase: BattlePhase
  readonly outcome: BattleOutcome | null
  readonly simulationTimeSeconds: number
  readonly settlementElapsedSeconds: number
  readonly nextEffectSequence: number
  readonly combatants: readonly CombatantState[]
  readonly projectiles: readonly BattleProjectile[]
  readonly areas: readonly BattleAreaEffect[]
}

export type BattleScenarioState =
  | {
      readonly type: 'arena'
    }
  | {
      readonly type: 'defense'
      readonly waves: readonly BattleWaveSetup[]
      readonly nextWaveIndex: number
      readonly enemyClearStartedAtSeconds: number | null
      readonly outpost: DefenseOutpostState
    }

export interface DefenseOutpostState {
  readonly positionX: number
  readonly unitWidth: number
  readonly currentDurability: number
  readonly maximumDurability: number
}

export type BattleEvent =
  | {
      readonly type: 'wave_started'
      readonly waveId: string
      readonly waveNumber: number
      readonly totalWaves: number
    }
  | {
      readonly type: 'basic_attack'
      readonly attackerId: string
      readonly targetId: string
      readonly damage: number
    }
  | {
      readonly type: 'combatant_defeated'
      readonly combatantId: string
    }
  | {
      readonly type: 'active_skill_started'
      readonly casterId: string
      readonly targetId: string
      readonly skillId: ActiveSkillId
    }
  | {
      readonly type: 'projectile_created'
      readonly projectileId: string
      readonly sourceId: string
    }
  | {
      readonly type: 'projectile_hit'
      readonly projectileId: string
      readonly targetId: string
    }
  | BattleDamageEvent
  | {
      readonly type: 'healing'
      readonly sourceId: string
      readonly targetId: string
      readonly amount: number
      readonly targetHealthBeforeHealing?: number
      readonly targetHealthAfterHealing?: number
      readonly effectSource: CombatEffectSource
    }
  | {
      readonly type: 'shield_applied'
      readonly sourceId: string
      readonly targetId: string
      readonly statusId: string
      readonly amount: number
      readonly effectSource: CombatEffectSource
    }
  | {
      readonly type: 'forced_displacement'
      readonly sourceId: string
      readonly targetId: string
      readonly distance: number
    }
  | {
      readonly type: 'status_applied'
      readonly sourceId: string
      readonly targetId: string
      readonly statusId: string
    }
  | {
      readonly type: 'status_expired' | 'periodic_tick'
      readonly sourceId: string
      readonly targetId: string
      readonly statusId: string
    }
  | {
      readonly type: 'area_created' | 'area_tick'
      readonly areaId: string
      readonly sourceId: string
    }
  | {
      readonly type: 'battle_finished'
      readonly outcome: BattleOutcome
    }
  | {
      readonly type: 'interception_started'
      readonly enemyId: string
      readonly interceptorId: string
    }
  | {
      readonly type: 'breakthrough_used'
      readonly enemyId: string
      readonly bypassedInterceptorId: string
    }
  | {
      readonly type: 'taunt_relationship_started'
      readonly enemyId: string
      readonly sourceId: string
    }
  | {
      readonly type: 'outpost_attack_started'
      readonly attackerId: string
    }
  | {
      readonly type: 'outpost_attack_cancelled'
      readonly attackerId: string
    }
  | {
      readonly type: 'outpost_damaged'
      readonly attackerId: string
      readonly damage: number
      readonly remainingDurability: number
    }
  | {
      readonly type: 'outpost_attack_completed'
      readonly attackerId: string
    }

export interface BattleStepResult {
  readonly state: BattleState
  readonly events: readonly BattleEvent[]
}

export interface BattleRenderFrame {
  readonly previous: BattleState
  readonly current: BattleState
  readonly interpolationAlpha: number
}
