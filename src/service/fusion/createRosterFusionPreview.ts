import type {
  FusionConfig,
  SkillProgressionConfig,
} from '../../configs/fusion/fusionConfig.ts'
import type {
  CandidateCharacter,
  RosterCharacter,
  SkillProgress,
} from '../character/characterTypes.ts'
import {
  calculateNewSkillDiscoveryChance,
} from './calculateNewSkillDiscoveryChance.ts'
import {
  calculateCandidateMaterialExperience,
  calculateRosterMaterialExperience,
} from './calculateFusionMaterialExperience.ts'
import {
  calculateSkillExperience,
  getExperienceRequiredForNextLevel,
} from './calculateSkillExperience.ts'
import type {
  FusionProfessionConfig,
  FusionCandidateBatch,
  FusionTargetSkillType,
  RosterFusionFailureReason,
  RosterFusionMaterialPreview,
  RosterFusionPreviewResult,
  RosterFusionSelection,
} from './fusionTypes.ts'

interface CreateRosterFusionPreviewOptions {
  readonly candidateBatch: FusionCandidateBatch
  readonly config: FusionConfig
  readonly professions: readonly FusionProfessionConfig[]
  readonly roster: readonly RosterCharacter[]
  readonly selection: RosterFusionSelection
  readonly unavailableCharacterIds: ReadonlySet<string>
}

function findMaterialDues(
  character: RosterCharacter,
  professions: readonly FusionProfessionConfig[],
): number {
  const profession = professions.find(
    ({ id }) => id === character.professionId,
  )

  if (!profession) {
    throw new Error(
      `Cannot preview roster fusion: profession config "${character.professionId}" was not found`,
    )
  }

  return profession.baseDuesPerSecond
}

function getTargetProgress(
  mainCharacter: RosterCharacter,
  targetSkillType: FusionTargetSkillType,
): SkillProgress {
  return targetSkillType === 'active'
    ? mainCharacter.activeSkillProgress
    : mainCharacter.passiveAbilityProgress
}

function getTargetProgression(
  config: FusionConfig,
  targetSkillType: FusionTargetSkillType,
): SkillProgressionConfig {
  return targetSkillType === 'active'
    ? config.activeSkillProgression
    : config.passiveAbilityProgression
}

function createMaterialPreviews(
  candidateBatch: FusionCandidateBatch,
  candidateMaterialId: string | null,
  config: FusionConfig,
  roster: readonly RosterCharacter[],
  materialCharacterIds: readonly string[],
  professions: readonly FusionProfessionConfig[],
  unavailableCharacterIds: ReadonlySet<string>,
):
  | {
      readonly ok: true
      readonly materials: readonly RosterFusionMaterialPreview[]
    }
  | {
      readonly ok: false
      readonly reason: RosterFusionFailureReason
    } {
  const materials: RosterFusionMaterialPreview[] = []

  for (const materialCharacterId of materialCharacterIds) {
    const character = roster.find(
      ({ id }) => id === materialCharacterId,
    )

    if (!character) {
      return {
        ok: false,
        reason: 'material_not_found',
      }
    }

    if (unavailableCharacterIds.has(character.id)) {
      return {
        ok: false,
        reason: 'material_unavailable',
      }
    }

    const experience = calculateRosterMaterialExperience(
      character.lifetimeFusionExperienceReceived,
      config,
    )

    materials.push({
      source: 'roster',
      character,
      duesPerSecond: findMaterialDues(character, professions),
      baseSkillExperience: experience.baseSkillExperience,
      recoveredSkillExperience:
        experience.recoveredSkillExperience,
      skillExperience: experience.totalSkillExperience,
    })
  }

  if (candidateMaterialId !== null) {
    if (!candidateBatch) {
      return {
        ok: false,
        reason: 'candidate_batch_not_found',
      }
    }

    const candidate = candidateBatch.candidates.find(
      ({ id }) => id === candidateMaterialId,
    )

    if (!candidate) {
      return {
        ok: false,
        reason: 'candidate_not_found',
      }
    }

    materials.push(createCandidateMaterialPreview(
      candidate,
      config,
    ))
  }

  return {
    ok: true,
    materials,
  }
}

function createCandidateMaterialPreview(
  candidate: CandidateCharacter,
  config: FusionConfig,
): RosterFusionMaterialPreview {
  const experience = calculateCandidateMaterialExperience(config)

  return {
    source: 'candidate',
    character: candidate,
    duesPerSecond: 0,
    baseSkillExperience: experience.baseSkillExperience,
    recoveredSkillExperience: 0,
    skillExperience: experience.totalSkillExperience,
  }
}

export function createRosterFusionPreview({
  candidateBatch,
  config,
  professions,
  roster,
  selection,
  unavailableCharacterIds,
}: CreateRosterFusionPreviewOptions): RosterFusionPreviewResult {
  if (selection.mainCharacterId === null) {
    return {
      ok: false,
      reason: 'main_character_not_selected',
    }
  }

  const mainCharacter = roster.find(
    ({ id }) => id === selection.mainCharacterId,
  )

  if (!mainCharacter) {
    return {
      ok: false,
      reason: 'main_character_not_found',
    }
  }

  if (unavailableCharacterIds.has(mainCharacter.id)) {
    return {
      ok: false,
      reason: 'main_character_unavailable',
    }
  }

  if (
    selection.rosterMaterialCharacterIds.length === 0
    && selection.candidateMaterialId === null
  ) {
    return {
      ok: false,
      reason: 'material_required',
    }
  }

  if (
    new Set(selection.rosterMaterialCharacterIds).size
    !== selection.rosterMaterialCharacterIds.length
  ) {
    return {
      ok: false,
      reason: 'duplicate_material',
    }
  }

  if (
    selection.rosterMaterialCharacterIds.includes(mainCharacter.id)
  ) {
    return {
      ok: false,
      reason: 'main_character_is_material',
    }
  }

  const materialResult = createMaterialPreviews(
    candidateBatch,
    selection.candidateMaterialId,
    config,
    roster,
    selection.rosterMaterialCharacterIds,
    professions,
    unavailableCharacterIds,
  )

  if (!materialResult.ok) {
    return materialResult
  }

  const materials = materialResult.materials

  if (selection.targetSkillType === null) {
    return {
      ok: false,
      reason: 'target_skill_not_selected',
    }
  }

  const currentSkillProgress = getTargetProgress(
    mainCharacter,
    selection.targetSkillType,
  )
  const progression = getTargetProgression(
    config,
    selection.targetSkillType,
  )

  if (currentSkillProgress.level === progression.maximumLevel) {
    return {
      ok: false,
      reason: 'target_skill_maximum_level',
    }
  }

  const totalSkillExperience =
    materials.reduce(
      (total, material) => total + material.skillExperience,
      0,
    )
  const skillExperience = calculateSkillExperience({
    addedExperience: totalSkillExperience,
    currentProgress: currentSkillProgress,
    progression,
  })

  return {
    ok: true,
    preview: {
      selection,
      mainCharacter,
      materials,
      releasedRosterCapacity:
        selection.rosterMaterialCharacterIds.length,
      totalLostDuesPerSecond: materials.reduce(
        (total, material) => total + material.duesPerSecond,
        0,
      ),
      totalSkillExperience,
      targetSkillType: selection.targetSkillType,
      maximumSkillLevel: progression.maximumLevel,
      currentSkillProgress,
      currentExperienceRequiredForNextLevel:
        getExperienceRequiredForNextLevel(
          currentSkillProgress,
          progression,
        ),
      projectedSkillProgress: skillExperience.progress,
      projectedExperienceRequiredForNextLevel:
        getExperienceRequiredForNextLevel(
          skillExperience.progress,
          progression,
        ),
      levelsGained: skillExperience.levelsGained,
      discardedExperience: skillExperience.discardedExperience,
      newSkillDiscoveryChance:
        calculateNewSkillDiscoveryChance({
          config,
          materialCount: materials.length,
        }),
    },
  }
}
