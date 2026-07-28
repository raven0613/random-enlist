import type {
  ActiveSkillBranch,
} from '../../configs/combat/activeSkills.ts'
import type {
  RosterCharacter,
} from '../../service/character/characterTypes.ts'
import {
  removeFormationMembers,
} from '../../service/combat/formation/formationOperations.ts'
import type {
  FormationData,
} from '../../service/combat/formation/formationTypes.ts'
import {
  requiresActiveSkillBranch,
} from '../../service/character/activeSkillBranch.ts'
import type {
  FusionPhase,
} from '../../service/fusion/fusionTypes.ts'
import {
  resolvePendingRosterFusionBranch,
} from '../../service/fusion/resolveRosterFusion.ts'
import type {
  RecruitmentPhase,
} from '../../service/recruitment/recruitmentTypes.ts'
import {
  getFusionCandidateBatch,
} from './getFusionCandidateBatch.ts'

interface ActiveSkillBranchStoreSnapshot {
  readonly currentFormation: FormationData
  readonly roster: readonly RosterCharacter[]
  readonly fusionPhase: FusionPhase
  readonly recruitmentPhase: RecruitmentPhase
}

type OpenActiveSkillBranchChoiceActionResult =
  | {
      readonly ok: true
    }
  | {
      readonly ok: false
      readonly reason:
        | 'fusion_already_open'
        | 'character_not_found'
        | 'active_skill_branch_not_required'
    }

type ResolveFusionActiveSkillBranchActionResult =
  | {
      readonly ok: true
    }
  | {
      readonly ok: false
      readonly reason:
        | 'no_active_skill_branch_choice_pending'
        | 'character_not_found'
        | 'active_skill_branch_not_required'
        | 'main_character_not_found'
        | 'material_not_found'
        | 'candidate_batch_not_found'
        | 'candidate_not_found'
    }

export interface ActiveSkillBranchStoreActions {
  readonly openActiveSkillBranchChoice: (
    characterId: string,
  ) => OpenActiveSkillBranchChoiceActionResult
  readonly resolveFusionActiveSkillBranch: (
    branch: ActiveSkillBranch,
  ) => ResolveFusionActiveSkillBranchActionResult
}

interface CreateActiveSkillBranchStoreActionsOptions {
  readonly get: () => ActiveSkillBranchStoreSnapshot
  readonly set: (
    state: Partial<ActiveSkillBranchStoreSnapshot>,
  ) => void
}

export function createActiveSkillBranchStoreActions({
  get,
  set,
}: CreateActiveSkillBranchStoreActionsOptions):
  ActiveSkillBranchStoreActions {
  return {
    openActiveSkillBranchChoice: (characterId) => {
      const state = get()

      if (state.fusionPhase.status !== 'closed') {
        return {
          ok: false,
          reason: 'fusion_already_open',
        }
      }

      const character = state.roster.find(
        ({ id }) => id === characterId,
      )

      if (!character) {
        return {
          ok: false,
          reason: 'character_not_found',
        }
      }

      if (
        !requiresActiveSkillBranch(
          character.activeSkillProgress,
        )
      ) {
        return {
          ok: false,
          reason: 'active_skill_branch_not_required',
        }
      }

      set({
        fusionPhase: {
          status: 'awaiting_active_skill_branch_choice',
          source: 'existing_character',
          characterId,
        },
      })

      return {
        ok: true,
      }
    },
    resolveFusionActiveSkillBranch: (branch) => {
      const state = get()

      if (
        state.fusionPhase.status
          !== 'awaiting_active_skill_branch_choice'
      ) {
        return {
          ok: false,
          reason: 'no_active_skill_branch_choice_pending',
        }
      }

      if (state.fusionPhase.source === 'existing_character') {
        const pendingCharacterId =
          state.fusionPhase.characterId
        const character = state.roster.find(
          ({ id }) => id === pendingCharacterId,
        )

        if (!character) {
          return {
            ok: false,
            reason: 'character_not_found',
          }
        }

        if (
          !requiresActiveSkillBranch(
            character.activeSkillProgress,
          )
        ) {
          return {
            ok: false,
            reason: 'active_skill_branch_not_required',
          }
        }

        set({
          roster: state.roster.map((rosterCharacter) =>
            rosterCharacter.id === character.id
              ? {
                  ...rosterCharacter,
                  activeSkillProgress: {
                    ...rosterCharacter.activeSkillProgress,
                    branch,
                  },
                }
              : rosterCharacter,
          ),
          fusionPhase: {
            status: 'closed',
          },
        })

        return {
          ok: true,
        }
      }

      const result = resolvePendingRosterFusionBranch({
        branch,
        candidateBatch: getFusionCandidateBatch(
          state.recruitmentPhase,
        ),
        pendingResult: state.fusionPhase.pendingResult,
        roster: state.roster,
      })

      if (!result.ok) {
        return result
      }

      set({
        currentFormation: removeFormationMembers(
          state.currentFormation,
          state.fusionPhase.pendingResult.preview.selection
            .rosterMaterialCharacterIds,
        ),
        roster: result.roster,
        recruitmentPhase:
          state.fusionPhase.pendingResult.preview.selection
            .candidateMaterialId === null
            ? state.recruitmentPhase
            : {
                status: 'closed',
              },
        fusionPhase: {
          status: 'closed',
        },
      })

      return {
        ok: true,
      }
    },
  }
}
