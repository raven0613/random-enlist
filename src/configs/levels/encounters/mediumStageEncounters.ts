import {
  boss,
  createStageEncounter,
  elite,
  guard,
  optionalMook,
} from './createStageEncounter.ts'

const ironfangTags = ['frontline', 'positioning'] as const
const emberTags = ['burst', 'backline'] as const
const mineTags = ['single_target', 'control'] as const

export const MEDIUM_STAGE_ENCOUNTERS = [
  createStageEncounter({
    id: 'ironfang_pass:approach', displayName: '巨豬與鬼祟者', challengeTags: ironfangTags,
    waves: [['iron_tusk'], ['iron_tusk', 'grave_sneak']],
  }),
  createStageEncounter({
    id: 'ironfang_pass:assault-path', displayName: '快慢夾擊', challengeTags: ironfangTags,
    waves: [
      ['iron_tusk', 'iron_tusk'],
      ['iron_tusk', 'grave_sneak', 'grave_sneak'],
      ['iron_tusk', 'iron_tusk', 'grave_sneak', 'grave_sneak'],
    ],
  }),
  createStageEncounter({
    id: 'ironfang_pass:crossroad', displayName: '突破隘口', challengeTags: ironfangTags,
    waves: [
      ['iron_tusk', 'iron_tusk'],
      ['iron_tusk', 'iron_tusk', 'grave_sneak', 'grave_sneak', optionalMook('grave_sneak')],
    ],
  }),
  createStageEncounter({
    id: 'ironfang_pass:elite', displayName: '厚重突破隊', challengeTags: ironfangTags,
    waves: [
      ['iron_tusk', 'iron_tusk'],
      [elite('crystal_golem'), 'grave_sneak', 'grave_sneak'],
      ['iron_tusk', 'iron_tusk', 'grave_sneak'],
    ],
  }),
  createStageEncounter({
    id: 'ironfang_pass:boss', displayName: '狼王奔襲', challengeTags: ironfangTags,
    waves: [
      ['iron_tusk', 'iron_tusk'],
      ['iron_tusk', 'grave_sneak', 'grave_sneak'],
      [boss('ironfang_alpha'), guard('iron_tusk'), guard('grave_sneak'), guard('grave_sneak')],
    ],
  }),
  createStageEncounter({
    id: 'ember_ruins:approach', displayName: '火球掩護', challengeTags: emberTags,
    waves: [
      ['bone_guard', 'bone_guard'],
      ['bone_guard', 'bone_guard', 'ember_shaman'],
    ],
  }),
  createStageEncounter({
    id: 'ember_ruins:assault-path', displayName: '連續爆裂', challengeTags: emberTags,
    waves: [
      ['bone_guard', 'bone_guard', 'ember_shaman'],
      ['bone_guard', 'bone_guard', 'ember_shaman', 'ember_shaman'],
      ['bone_guard', 'bone_guard', 'bone_guard', 'ember_shaman', 'ember_shaman'],
    ],
  }),
  createStageEncounter({
    id: 'ember_ruins:crossroad', displayName: '火雷交叉', challengeTags: emberTags,
    waves: [
      ['bone_guard', 'ember_shaman', 'ember_shaman'],
      ['bone_guard', 'bone_guard', 'ember_shaman', 'storm_cultist'],
    ],
  }),
  createStageEncounter({
    id: 'ember_ruins:elite', displayName: '魔像掩護施法', challengeTags: emberTags,
    waves: [
      ['bone_guard', 'bone_guard', 'ember_shaman'],
      [elite('crystal_golem'), 'ember_shaman', 'ember_shaman'],
      ['bone_guard', 'bone_guard', 'ember_shaman', 'storm_cultist'],
    ],
  }),
  createStageEncounter({
    id: 'ember_ruins:boss', displayName: '燼火儀式', challengeTags: emberTags,
    waves: [
      ['bone_guard', 'bone_guard', 'ember_shaman'],
      ['bone_guard', 'ember_shaman', 'ember_shaman', 'storm_cultist'],
      [boss('cinder_oracle'), guard('bone_guard'), guard('ember_shaman'), guard('ember_shaman')],
    ],
  }),
  createStageEncounter({
    id: 'whisper_mine:approach', displayName: '洞蝠與魔像', challengeTags: mineTags,
    waves: [
      ['cave_bat', 'cave_bat', 'cave_bat'],
      ['crystal_golem'],
      ['crystal_golem', 'cave_bat', 'cave_bat'],
    ],
  }),
  createStageEncounter({
    id: 'whisper_mine:assault-path', displayName: '重量差增援', challengeTags: mineTags,
    waves: [
      ['cave_bat', 'cave_bat', 'cave_bat', 'cave_bat'],
      ['crystal_golem', 'crystal_golem', 'cave_bat', 'cave_bat', 'cave_bat', 'cave_bat'],
    ],
  }),
  createStageEncounter({
    id: 'whisper_mine:crossroad', displayName: '交替重量波', challengeTags: mineTags,
    waves: [
      ['crystal_golem'],
      ['cave_bat', 'cave_bat', 'cave_bat'],
      ['crystal_golem', 'crystal_golem', 'cave_bat', 'cave_bat'],
    ],
  }),
  createStageEncounter({
    id: 'whisper_mine:elite', displayName: '礦坑飽和', challengeTags: mineTags,
    waves: [
      ['crystal_golem'],
      ['cave_bat', 'cave_bat', 'cave_bat', 'cave_bat'],
      [elite('crystal_golem'), 'crystal_golem', 'cave_bat', 'cave_bat', 'cave_bat', 'cave_bat', optionalMook('cave_bat')],
    ],
  }),
  createStageEncounter({
    id: 'whisper_mine:boss', displayName: '深礦掘進', challengeTags: mineTags,
    waves: [
      ['cave_bat', 'cave_bat', 'cave_bat', 'cave_bat'],
      ['crystal_golem', 'crystal_golem'],
      [boss('deep_delver'), guard('cave_bat'), guard('cave_bat'), guard('crystal_golem')],
    ],
  }),
] as const
