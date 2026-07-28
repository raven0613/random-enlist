import type {
  CharacterGenerationConfig,
} from '../../configs/character/characterGenerationConfig.ts'
import type {
  FusionConfig,
} from '../../configs/fusion/fusionConfig.ts'
import type {
  RandomSource,
  RosterCharacter,
} from '../../service/character/characterTypes.ts'
import type {
  FormationData,
} from '../../service/combat/formation/formationTypes.ts'
import {
  removeFormationMembers,
} from '../../service/combat/formation/formationOperations.ts'
import type {
  RecruitmentPhase,
} from '../../service/recruitment/recruitmentTypes.ts'
import {
  createRosterFusionPreview,
} from '../../service/fusion/createRosterFusionPreview.ts'
import {
  getUnavailableFusionCharacterIds,
} from '../../service/fusion/getUnavailableFusionCharacterIds.ts'
import type {
  FusionNewSkillChoice,
  FusionPhase,
  FusionTargetSkillType,
  RosterFusionFailureReason,
  RosterFusionPreviewResult,
} from '../../service/fusion/fusionTypes.ts'
import {
  confirmRosterFusion,
  resolvePendingRosterFusion,
} from '../../service/fusion/resolveRosterFusion.ts'
import {
  createActiveSkillBranchStoreActions,
} from './activeSkillBranchStoreActions.ts'
import type {
  ActiveSkillBranchStoreActions,
} from './activeSkillBranchStoreActions.ts'
import {
  getFusionCandidateBatch,
} from './getFusionCandidateBatch.ts'

interface FusionStoreSnapshot {
  readonly roster: readonly RosterCharacter[]
  readonly fusionPhase: FusionPhase
  readonly battleStatus: 'preparing' | 'fighting' | 'finished'
  readonly currentFormation: FormationData
  readonly recruitmentPhase: RecruitmentPhase
}
type ConfirmFusionActionResult =
  | {
      readonly ok: true
      readonly status:
        | 'completed'
        | 'awaiting_new_skill_choice'
        | 'awaiting_active_skill_branch_choice'
    }
  | {
      readonly ok: false
      readonly reason:
        | RosterFusionFailureReason
        | 'fusion_not_configuring'
        | 'new_skill_choice_pending'
        | 'active_skill_branch_choice_pending'
    }

type ResolveFusionNewSkillActionResult =
  | {
      readonly ok: true
    }
  | {
      readonly ok: false
      readonly reason:
        | 'main_character_not_found'
        | 'material_not_found'
        | 'candidate_batch_not_found'
        | 'candidate_not_found'
        | 'no_new_skill_choice_pending'
    }

export interface FusionStoreActions
  extends ActiveSkillBranchStoreActions {
  readonly openFusion: () => void
  readonly openFusionWithCandidate: (
    candidateId: string,
  ) =>
    | {
        readonly ok: true
      }
    | {
        readonly ok: false
        readonly reason:
          | 'candidate_batch_not_found'
          | 'candidate_not_found'
          | 'fusion_already_open'
      }
  readonly closeFusion: () => void
  readonly selectFusionMainCharacter: (
    characterId: string,
  ) => void
  readonly toggleFusionRosterMaterial: (
    characterId: string,
  ) => void
  readonly selectFusionCandidateMaterial: (
    candidateId: string | null,
  ) => void
  readonly selectFusionTargetSkill: (
    targetSkillType: FusionTargetSkillType,
  ) => void
  readonly getFusionPreview: () => RosterFusionPreviewResult
  readonly confirmFusion: () => ConfirmFusionActionResult
  readonly resolveFusionNewSkill: (
    choice: FusionNewSkillChoice,
  ) => ResolveFusionNewSkillActionResult
}

interface CreateFusionStoreActionsOptions {
  readonly characterGenerationConfig: CharacterGenerationConfig
  readonly fusionConfig: FusionConfig
  readonly get: () => FusionStoreSnapshot
  readonly randomSource: RandomSource
  readonly set: (
    state: Partial<
      Pick<
        FusionStoreSnapshot,
        | 'currentFormation'
        | 'fusionPhase'
        | 'recruitmentPhase'
        | 'roster'
      >
    >,
  ) => void
}

function getClosedPreviewResult(): RosterFusionPreviewResult {
  return {
    ok: false,
    reason: 'main_character_not_selected',
  }
}

export function createFusionStoreActions({
  characterGenerationConfig,
  fusionConfig,
  get,
  randomSource,
  set,
}: CreateFusionStoreActionsOptions): FusionStoreActions {
  const getFusionPreview = (): RosterFusionPreviewResult => {
    const state = get()

    if (state.fusionPhase.status !== 'configuring') {
      return getClosedPreviewResult()
    }

    return createRosterFusionPreview({
      candidateBatch: getFusionCandidateBatch(
        state.recruitmentPhase,
      ),
      config: fusionConfig,
      professions: characterGenerationConfig.professions,
      roster: state.roster,
      selection: state.fusionPhase.selection,
      unavailableCharacterIds: getUnavailableFusionCharacterIds(
        state,
      ),
    })
  }

  return {
    ...createActiveSkillBranchStoreActions({
      get,
      set,
    }),
    openFusion: () => {
      if (get().fusionPhase.status !== 'closed') {
        return
      }

      set({
        fusionPhase: {
          status: 'configuring',
          selection: {
            candidateMaterialId: null,
            mainCharacterId: null,
            rosterMaterialCharacterIds: [],
            targetSkillType: null,
          },
        },
      })
    },
    openFusionWithCandidate: (candidateId) => {
      const state = get()

      if (state.fusionPhase.status !== 'closed') {
        return {
          ok: false,
          reason: 'fusion_already_open',
        }
      }

      const candidateBatch = getFusionCandidateBatch(
        state.recruitmentPhase,
      )

      if (!candidateBatch) {
        return {
          ok: false,
          reason: 'candidate_batch_not_found',
        }
      }

      const candidateExists = candidateBatch.candidates.some(
        ({ id }) => id === candidateId,
      )

      if (!candidateExists) {
        return {
          ok: false,
          reason: 'candidate_not_found',
        }
      }

      set({
        fusionPhase: {
          status: 'configuring',
          selection: {
            candidateMaterialId: candidateId,
            mainCharacterId: null,
            rosterMaterialCharacterIds: [],
            targetSkillType: null,
          },
        },
      })

      return {
        ok: true,
      }
    },
    closeFusion: () => {
      if (get().fusionPhase.status !== 'configuring') {
        return
      }

      set({
        fusionPhase: {
          status: 'closed',
        },
      })
    },
    selectFusionMainCharacter: (characterId) => {
      const phase = get().fusionPhase

      if (phase.status !== 'configuring') {
        return
      }

      set({
        fusionPhase: {
          status: 'configuring',
          selection: {
            ...phase.selection,
            mainCharacterId: characterId,
            rosterMaterialCharacterIds:
              phase.selection.rosterMaterialCharacterIds.filter(
                (materialCharacterId) =>
                  materialCharacterId !== characterId,
              ),
          },
        },
      })
    },
    toggleFusionRosterMaterial: (characterId) => {
      const phase = get().fusionPhase

      if (
        phase.status !== 'configuring'
        || phase.selection.mainCharacterId === characterId
      ) {
        return
      }

      const isSelected =
        phase.selection.rosterMaterialCharacterIds.includes(
          characterId,
        )

      set({
        fusionPhase: {
          status: 'configuring',
          selection: {
            ...phase.selection,
            rosterMaterialCharacterIds: isSelected
              ? phase.selection.rosterMaterialCharacterIds.filter(
                  (materialCharacterId) =>
                    materialCharacterId !== characterId,
                )
              : [
                  ...phase.selection.rosterMaterialCharacterIds,
                  characterId,
                ],
          },
        },
      })
    },
    selectFusionCandidateMaterial: (candidateId) => {
      const phase = get().fusionPhase

      if (phase.status !== 'configuring') {
        return
      }

      set({
        fusionPhase: {
          status: 'configuring',
          selection: {
            ...phase.selection,
            candidateMaterialId: candidateId,
          },
        },
      })
    },
    selectFusionTargetSkill: (targetSkillType) => {
      const phase = get().fusionPhase

      if (phase.status !== 'configuring') {
        return
      }

      set({
        fusionPhase: {
          status: 'configuring',
          selection: {
            ...phase.selection,
            targetSkillType,
          },
        },
      })
    },
    getFusionPreview,
    confirmFusion: () => {
      const state = get()

      if (state.fusionPhase.status === 'awaiting_new_skill_choice') {
        return {
          ok: false,
          reason: 'new_skill_choice_pending',
        }
      }

      if (
        state.fusionPhase.status
          === 'awaiting_active_skill_branch_choice'
      ) {
        return {
          ok: false,
          reason: 'active_skill_branch_choice_pending',
        }
      }

      if (state.fusionPhase.status !== 'configuring') {
        return {
          ok: false,
          reason: 'fusion_not_configuring',
        }
      }

      const result = confirmRosterFusion({
        activeSkills: characterGenerationConfig.activeSkills,
        candidateBatch: getFusionCandidateBatch(
          state.recruitmentPhase,
        ),
        config: fusionConfig,
        passiveAbilities: characterGenerationConfig.passiveAbilities,
        professions: characterGenerationConfig.professions,
        randomSource,
        roster: state.roster,
        selection: state.fusionPhase.selection,
        unavailableCharacterIds:
          getUnavailableFusionCharacterIds(state),
      })

      if (!result.ok) {
        return result
      }

      if (result.status === 'completed') {
        const recruitmentPhase = state.fusionPhase.selection
          .candidateMaterialId === null
            ? state.recruitmentPhase
            : {
                status: 'closed' as const,
              }
        set({
          currentFormation: removeFormationMembers(
            state.currentFormation,
            state.fusionPhase.selection
              .rosterMaterialCharacterIds,
          ),
          roster: result.roster,
          recruitmentPhase,
          fusionPhase: {
            status: 'closed',
          },
        })
      } else if (result.status === 'awaiting_new_skill_choice') {
        set({
          fusionPhase: {
            status: 'awaiting_new_skill_choice',
            pendingResult: result.pendingResult,
          },
        })
      } else {
        set({
          fusionPhase: {
            status: 'awaiting_active_skill_branch_choice',
            source: 'fusion',
            pendingResult: result.pendingResult,
          },
        })
      }

      return {
        ok: true,
        status: result.status,
      }
    },
    resolveFusionNewSkill: (choice) => {
      const state = get()

      if (
        state.fusionPhase.status
        !== 'awaiting_new_skill_choice'
      ) {
        return {
          ok: false,
          reason: 'no_new_skill_choice_pending',
        }
      }

      const result = resolvePendingRosterFusion({
        candidateBatch: getFusionCandidateBatch(
          state.recruitmentPhase,
        ),
        choice,
        pendingResult: state.fusionPhase.pendingResult,
        roster: state.roster,
      })

      if (!result.ok) {
        return result
      }

      if (
        result.status
          === 'awaiting_active_skill_branch_choice'
      ) {
        set({
          fusionPhase: {
            status: 'awaiting_active_skill_branch_choice',
            source: 'fusion',
            pendingResult: result.pendingResult,
          },
        })

        return {
          ok: true,
        }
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
