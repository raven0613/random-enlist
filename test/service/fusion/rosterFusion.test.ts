import assert from 'node:assert/strict'
import test from 'node:test'
import {
  PROFESSIONS,
} from '../../../src/configs/character/professions.ts'
import {
  ACTIVE_SKILLS,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  PASSIVE_ABILITIES,
} from '../../../src/configs/combat/passiveAbilities.ts'
import {
  FUSION_CONFIG,
} from '../../../src/configs/fusion/fusionConfig.ts'
import {
  calculateNewSkillDiscoveryChance,
} from '../../../src/service/fusion/calculateNewSkillDiscoveryChance.ts'
import {
  calculateSkillExperience,
} from '../../../src/service/fusion/calculateSkillExperience.ts'
import {
  confirmRosterFusion,
} from '../../../src/service/fusion/resolveRosterFusion.ts'
import {
  createRosterFusionPreview,
} from '../../../src/service/fusion/createRosterFusionPreview.ts'
import {
  createRosterCharacter,
} from '../../fixtures/createRosterCharacter.ts'

const mainCharacter = createRosterCharacter('main', {
  activeSkillProgress: {
    level: 1,
    experience: 20,
    branch: null,
  },
})
const firstMaterial = createRosterCharacter('material-1', {
  lifetimeFusionExperienceReceived: 5,
})
const secondMaterial = createRosterCharacter('material-2', {
  professionId: PROFESSIONS[1]?.id,
})
const roster = [
  mainCharacter,
  firstMaterial,
  secondMaterial,
]
const activeSelection = {
  candidateMaterialId: null,
  mainCharacterId: mainCharacter.id,
  rosterMaterialCharacterIds: [
    firstMaterial.id,
    secondMaterial.id,
  ],
  targetSkillType: 'active' as const,
}

test('previews multiple formal materials from shared config calculations', () => {
  const previewResult = createRosterFusionPreview({
    candidateBatch: null,
    config: FUSION_CONFIG,
    professions: PROFESSIONS,
    roster,
    selection: activeSelection,
    unavailableCharacterIds: new Set(),
  })

  assert.equal(previewResult.ok, true)

  if (!previewResult.ok) {
    return
  }

  const totalSkillExperience =
    FUSION_CONFIG.rosterMaterialBaseSkillExperience
      * activeSelection.rosterMaterialCharacterIds.length
    + Math.ceil(
      firstMaterial.lifetimeFusionExperienceReceived
      * FUSION_CONFIG
        .rosterMaterialLifetimeFusionExperienceRecoveryRatio,
    )
  const expectedProgress = calculateSkillExperience({
    addedExperience: totalSkillExperience,
    currentProgress: mainCharacter.activeSkillProgress,
    progression: FUSION_CONFIG.activeSkillProgression,
  }).progress

  assert.equal(previewResult.preview.mainCharacter, mainCharacter)
  assert.deepEqual(
    previewResult.preview.materials.map(({ character }) => character),
    [firstMaterial, secondMaterial],
  )
  assert.equal(
    previewResult.preview.releasedRosterCapacity,
    activeSelection.rosterMaterialCharacterIds.length,
  )
  assert.equal(
    previewResult.preview.totalSkillExperience,
    totalSkillExperience,
  )
  assert.deepEqual(
    previewResult.preview.materials.map((material) => ({
      baseSkillExperience: material.baseSkillExperience,
      recoveredSkillExperience: material.recoveredSkillExperience,
      skillExperience: material.skillExperience,
    })),
    [
      {
        baseSkillExperience:
          FUSION_CONFIG.rosterMaterialBaseSkillExperience,
        recoveredSkillExperience: Math.ceil(
          firstMaterial.lifetimeFusionExperienceReceived
          * FUSION_CONFIG
            .rosterMaterialLifetimeFusionExperienceRecoveryRatio,
        ),
        skillExperience:
          FUSION_CONFIG.rosterMaterialBaseSkillExperience
          + Math.ceil(
            firstMaterial.lifetimeFusionExperienceReceived
            * FUSION_CONFIG
              .rosterMaterialLifetimeFusionExperienceRecoveryRatio,
          ),
      },
      {
        baseSkillExperience:
          FUSION_CONFIG.rosterMaterialBaseSkillExperience,
        recoveredSkillExperience: 0,
        skillExperience:
          FUSION_CONFIG.rosterMaterialBaseSkillExperience,
      },
    ],
  )
  assert.deepEqual(
    previewResult.preview.projectedSkillProgress,
    expectedProgress,
  )
  assert.equal(
    previewResult.preview.newSkillDiscoveryChance,
    calculateNewSkillDiscoveryChance({
      config: FUSION_CONFIG,
      materialCount:
        activeSelection.rosterMaterialCharacterIds.length,
    }),
  )
  assert.equal(
    previewResult.preview.totalLostDuesPerSecond,
    previewResult.preview.materials.reduce(
      (total, material) => total + material.duesPerSecond,
      0,
    ),
  )
})

test('rejects duplicate, missing, self, locked, and maximum-level selections', () => {
  const cases = [
    {
      selection: {
        ...activeSelection,
        mainCharacterId: null,
      },
      unavailableCharacterIds: new Set<string>(),
      reason: 'main_character_not_selected',
    },
    {
      selection: {
        ...activeSelection,
        mainCharacterId: 'missing',
      },
      unavailableCharacterIds: new Set<string>(),
      reason: 'main_character_not_found',
    },
    {
      selection: {
        ...activeSelection,
        rosterMaterialCharacterIds: [],
      },
      unavailableCharacterIds: new Set<string>(),
      reason: 'material_required',
    },
    {
      selection: {
        ...activeSelection,
        rosterMaterialCharacterIds: [
          firstMaterial.id,
          firstMaterial.id,
        ],
      },
      unavailableCharacterIds: new Set<string>(),
      reason: 'duplicate_material',
    },
    {
      selection: {
        ...activeSelection,
        rosterMaterialCharacterIds: [mainCharacter.id],
      },
      unavailableCharacterIds: new Set<string>(),
      reason: 'main_character_is_material',
    },
    {
      selection: {
        ...activeSelection,
        rosterMaterialCharacterIds: ['missing'],
      },
      unavailableCharacterIds: new Set<string>(),
      reason: 'material_not_found',
    },
    {
      selection: activeSelection,
      unavailableCharacterIds: new Set([mainCharacter.id]),
      reason: 'main_character_unavailable',
    },
    {
      selection: activeSelection,
      unavailableCharacterIds: new Set([firstMaterial.id]),
      reason: 'material_unavailable',
    },
    {
      selection: {
        ...activeSelection,
        targetSkillType: null,
      },
      unavailableCharacterIds: new Set<string>(),
      reason: 'target_skill_not_selected',
    },
    {
      roster: [
        {
          ...mainCharacter,
          activeSkillProgress: {
            level: FUSION_CONFIG.activeSkillProgression.maximumLevel,
            experience: 0,
            branch: 'B',
          },
        },
        firstMaterial,
      ],
      selection: {
        ...activeSelection,
        rosterMaterialCharacterIds: [firstMaterial.id],
      },
      unavailableCharacterIds: new Set<string>(),
      reason: 'target_skill_maximum_level',
    },
  ] as const

  for (const fusionCase of cases) {
    const result = createRosterFusionPreview({
      candidateBatch: null,
      config: FUSION_CONFIG,
      professions: PROFESSIONS,
      roster: fusionCase.roster ?? roster,
      selection: fusionCase.selection,
      unavailableCharacterIds: fusionCase.unavailableCharacterIds,
    })

    assert.deepEqual(result, {
      ok: false,
      reason: fusionCase.reason,
    })
  }
})

test('completes immediately and rolls discovery once when no skill appears', () => {
  let randomCallCount = 0
  const rosterBeforeFusion = structuredClone(roster)

  const result = confirmRosterFusion({
    activeSkills: ACTIVE_SKILLS,
    candidateBatch: null,
    config: FUSION_CONFIG,
    passiveAbilities: PASSIVE_ABILITIES,
    professions: PROFESSIONS,
    randomSource: () => {
      randomCallCount += 1
      return FUSION_CONFIG.maximumNewSkillDiscoveryChance
    },
    roster,
    selection: activeSelection,
    unavailableCharacterIds: new Set(),
  })

  assert.equal(result.ok, true)
  assert.equal(randomCallCount, 1)
  assert.deepEqual(roster, rosterBeforeFusion)

  if (!result.ok || result.status !== 'completed') {
    return
  }

  assert.deepEqual(
    result.roster.map(({ id }) => id),
    [mainCharacter.id],
  )
  assert.deepEqual(
    result.roster[0]?.activeSkillProgress,
    {
      ...result.preview.projectedSkillProgress,
      branch: mainCharacter.activeSkillProgress.branch,
    },
  )
  assert.equal(
    result.roster[0]?.lifetimeFusionExperienceReceived,
    mainCharacter.lifetimeFusionExperienceReceived
      + result.preview.totalSkillExperience,
  )
})
