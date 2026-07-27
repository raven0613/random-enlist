import type {
  ProfessionId,
} from '../../configs/character/professions.ts'
import type {
  ActiveSkillId,
} from '../../configs/combat/activeSkills.ts'
import type {
  PassiveAbilityId,
} from '../../configs/combat/passiveAbilities.ts'
import type {
  CandidateCharacter,
  RosterCharacter,
  SkillProgress,
} from '../character/characterTypes.ts'
import type {
  RecruitmentBatch,
} from '../recruitment/recruitmentTypes.ts'

export type FusionTargetSkillType = 'active' | 'passive'

export interface RosterFusionSelection {
  readonly candidateMaterialId: string | null
  readonly mainCharacterId: string | null
  readonly rosterMaterialCharacterIds: readonly string[]
  readonly targetSkillType: FusionTargetSkillType | null
}

export type RosterFusionFailureReason =
  | 'main_character_not_selected'
  | 'main_character_not_found'
  | 'main_character_unavailable'
  | 'material_required'
  | 'duplicate_material'
  | 'main_character_is_material'
  | 'material_not_found'
  | 'material_unavailable'
  | 'candidate_batch_not_found'
  | 'candidate_not_found'
  | 'target_skill_not_selected'
  | 'target_skill_maximum_level'

export type RosterFusionMaterialPreview =
  | {
      readonly source: 'roster'
      readonly character: RosterCharacter
      readonly duesPerSecond: number
      readonly baseSkillExperience: number
      readonly recoveredSkillExperience: number
      readonly skillExperience: number
    }
  | {
      readonly source: 'candidate'
      readonly character: CandidateCharacter
      readonly duesPerSecond: 0
      readonly baseSkillExperience: number
      readonly recoveredSkillExperience: 0
      readonly skillExperience: number
    }

export interface RosterFusionPreview {
  readonly selection: RosterFusionSelection
  readonly mainCharacter: RosterCharacter
  readonly materials: readonly RosterFusionMaterialPreview[]
  readonly releasedRosterCapacity: number
  readonly totalLostDuesPerSecond: number
  readonly totalSkillExperience: number
  readonly targetSkillType: FusionTargetSkillType
  readonly maximumSkillLevel: number
  readonly currentSkillProgress: SkillProgress
  readonly currentExperienceRequiredForNextLevel: number | null
  readonly projectedSkillProgress: SkillProgress
  readonly projectedExperienceRequiredForNextLevel: number | null
  readonly levelsGained: number
  readonly discardedExperience: number
  readonly newSkillDiscoveryChance: number
}

export type RosterFusionPreviewResult =
  | {
      readonly ok: true
      readonly preview: RosterFusionPreview
    }
  | {
      readonly ok: false
      readonly reason: RosterFusionFailureReason
    }

export type DiscoveredSkill =
  | {
      readonly type: 'active'
      readonly id: ActiveSkillId
    }
  | {
      readonly type: 'passive'
      readonly id: PassiveAbilityId
    }

export interface PendingRosterFusionResult {
  readonly preview: RosterFusionPreview
  readonly newSkill: DiscoveredSkill
  readonly settledLifetimeFusionExperienceReceived: number
}

export interface PendingRosterFusionBranchResult {
  readonly preview: RosterFusionPreview
  readonly settledMainCharacter: RosterCharacter
}

export type ConfirmRosterFusionResult =
  | {
      readonly ok: false
      readonly reason: RosterFusionFailureReason
    }
  | {
      readonly ok: true
      readonly status: 'completed'
      readonly preview: RosterFusionPreview
      readonly roster: readonly RosterCharacter[]
    }
  | {
      readonly ok: true
      readonly status: 'awaiting_new_skill_choice'
      readonly pendingResult: PendingRosterFusionResult
      readonly roster: readonly RosterCharacter[]
    }
  | {
      readonly ok: true
      readonly status: 'awaiting_active_skill_branch_choice'
      readonly pendingResult: PendingRosterFusionBranchResult
      readonly roster: readonly RosterCharacter[]
    }

export type FusionNewSkillChoice = 'keep_original' | 'accept_new'

export type ResolvePendingRosterFusionResult =
  | {
      readonly ok: true
      readonly status: 'completed'
      readonly roster: readonly RosterCharacter[]
    }
  | {
      readonly ok: true
      readonly status: 'awaiting_active_skill_branch_choice'
      readonly pendingResult: PendingRosterFusionBranchResult
      readonly roster: readonly RosterCharacter[]
    }
  | {
      readonly ok: false
      readonly reason:
        | 'main_character_not_found'
        | 'material_not_found'
        | 'candidate_batch_not_found'
        | 'candidate_not_found'
    }

export type ResolvePendingRosterFusionBranchResult =
  | {
      readonly ok: true
      readonly roster: readonly RosterCharacter[]
    }
  | {
      readonly ok: false
      readonly reason:
        | 'main_character_not_found'
        | 'material_not_found'
        | 'candidate_batch_not_found'
        | 'candidate_not_found'
    }

export type FusionPhase =
  | {
      readonly status: 'closed'
    }
  | {
      readonly status: 'configuring'
      readonly selection: RosterFusionSelection
    }
  | {
      readonly status: 'awaiting_new_skill_choice'
      readonly pendingResult: PendingRosterFusionResult
    }
  | {
      readonly status: 'awaiting_active_skill_branch_choice'
      readonly source: 'fusion'
      readonly pendingResult: PendingRosterFusionBranchResult
    }
  | {
      readonly status: 'awaiting_active_skill_branch_choice'
      readonly source: 'existing_character'
      readonly characterId: string
    }

export interface FusionProfessionConfig {
  readonly id: ProfessionId
  readonly baseDuesPerSecond: number
}

export type FusionCandidateBatch = RecruitmentBatch | null
