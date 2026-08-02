import {
  boss,
  createStageEncounter,
  elite,
  guard,
  optionalMook,
} from './createStageEncounter.ts'

const bloodTags = ['sustain', 'burst'] as const
const stormTags = ['control', 'backline'] as const
const voidTags = ['positioning', 'sustain'] as const

export const HIGH_STAGE_ENCOUNTERS = [
  createStageEncounter({
    id: 'bloodmoon_chapel:approach', displayName: '侍祭初現', challengeTags: bloodTags,
    waves: [['bone_guard', 'blood_acolyte'], ['bone_guard', 'blood_acolyte', 'ember_shaman']],
  }),
  createStageEncounter({
    id: 'bloodmoon_chapel:battle-path', displayName: '血火輪替', challengeTags: bloodTags,
    waves: [
      ['bone_guard', 'bone_guard', 'blood_acolyte'],
      ['ember_shaman', 'ember_shaman', 'blood_acolyte'],
      ['bone_guard', 'bone_guard', 'blood_acolyte', 'blood_acolyte'],
    ],
  }),
  createStageEncounter({
    id: 'bloodmoon_chapel:second-line', displayName: '儀式防線', challengeTags: bloodTags,
    waves: [
      ['bone_guard', 'bone_guard'],
      ['blood_acolyte', 'ember_shaman', 'ember_shaman'],
      ['bone_guard', 'bone_guard', 'blood_acolyte', 'ember_shaman'],
    ],
  }),
  createStageEncounter({
    id: 'bloodmoon_chapel:elite-shortcut', displayName: '潛獵中斷', challengeTags: bloodTags,
    waves: [
      ['bone_guard', 'bone_guard', 'blood_acolyte'],
      ['void_stalker', 'void_stalker'],
      [elite('blood_acolyte'), 'bone_guard', 'bone_guard', 'ember_shaman'],
    ],
  }),
  createStageEncounter({
    id: 'bloodmoon_chapel:deep-line', displayName: '深處血火', challengeTags: bloodTags,
    waves: [
      ['bone_guard', 'blood_acolyte'],
      ['void_stalker', 'ember_shaman'],
      ['bone_guard', 'bone_guard', 'blood_acolyte', 'ember_shaman', 'ember_shaman'],
    ],
  }),
  createStageEncounter({
    id: 'bloodmoon_chapel:last-line', displayName: '決戰儀式', challengeTags: bloodTags,
    waves: [
      ['bone_guard', 'bone_guard', 'blood_acolyte'],
      ['ember_shaman', 'ember_shaman', 'void_stalker'],
      ['bone_guard', 'bone_guard', 'blood_acolyte', 'blood_acolyte', 'ember_shaman'],
    ],
  }),
  createStageEncounter({
    id: 'bloodmoon_chapel:elite', displayName: '女院親衛', challengeTags: bloodTags,
    waves: [
      ['bone_guard', 'bone_guard'],
      ['blood_acolyte', 'blood_acolyte', 'ember_shaman'],
      [elite('blood_acolyte'), 'bone_guard', 'bone_guard', 'ember_shaman', 'void_stalker', 'void_stalker', optionalMook('grave_sneak')],
    ],
  }),
  createStageEncounter({
    id: 'bloodmoon_chapel:boss', displayName: '緋紅大儀式', challengeTags: bloodTags,
    waves: [
      ['bone_guard', 'bone_guard', 'blood_acolyte'],
      ['ember_shaman', 'ember_shaman', 'void_stalker'],
      [boss('crimson_abbess'), guard('bone_guard'), guard('bone_guard'), guard('void_stalker'), guard('void_stalker')],
    ],
  }),
  createStageEncounter({
    id: 'stormwatch_fortress:approach', displayName: '弓手初現', challengeTags: stormTags,
    waves: [['bone_guard', 'ruin_archer'], ['bone_guard', 'ruin_archer', 'ruin_archer']],
  }),
  createStageEncounter({
    id: 'stormwatch_fortress:battle-path', displayName: '風暴交火', challengeTags: stormTags,
    waves: [
      ['bone_guard', 'bone_guard', 'ruin_archer'],
      ['storm_cultist', 'storm_cultist', 'bone_guard'],
      ['bone_guard', 'bone_guard', 'ruin_archer', 'ruin_archer', 'storm_cultist'],
    ],
  }),
  createStageEncounter({
    id: 'stormwatch_fortress:second-line', displayName: '遠程分工', challengeTags: stormTags,
    waves: [
      ['bone_guard', 'bone_guard'],
      ['ruin_archer', 'ruin_archer', 'storm_cultist'],
      ['bone_guard', 'bone_guard', 'ruin_archer', 'storm_cultist', 'storm_cultist'],
    ],
  }),
  createStageEncounter({
    id: 'stormwatch_fortress:elite-shortcut', displayName: '魔像砲台', challengeTags: stormTags,
    waves: [
      ['bone_guard', 'bone_guard', 'ruin_archer'],
      ['crystal_golem', 'ruin_archer', 'ruin_archer'],
      [elite('storm_cultist'), 'bone_guard', 'bone_guard'],
    ],
  }),
  createStageEncounter({
    id: 'stormwatch_fortress:deep-line', displayName: '深堡齊射', challengeTags: stormTags,
    waves: [
      ['bone_guard', 'ruin_archer', 'ruin_archer'],
      ['bone_guard', 'bone_guard', 'ruin_archer', 'ruin_archer', 'storm_cultist', 'storm_cultist'],
    ],
  }),
  createStageEncounter({
    id: 'stormwatch_fortress:last-line', displayName: '決戰砲列', challengeTags: stormTags,
    waves: [
      ['bone_guard', 'bone_guard', 'ruin_archer', 'ruin_archer'],
      ['bone_guard', 'bone_guard', 'storm_cultist', 'storm_cultist'],
      ['bone_guard', 'bone_guard', 'bone_guard', 'ruin_archer', 'ruin_archer', 'storm_cultist'],
    ],
  }),
  createStageEncounter({
    id: 'stormwatch_fortress:elite', displayName: '風暴親衛', challengeTags: stormTags,
    waves: [
      ['bone_guard', 'bone_guard', 'ruin_archer'],
      ['crystal_golem', 'storm_cultist'],
      [elite('storm_cultist'), 'bone_guard', 'bone_guard', 'ruin_archer', 'ruin_archer'],
    ],
  }),
  createStageEncounter({
    id: 'stormwatch_fortress:boss', displayName: '僭主風暴陣', challengeTags: stormTags,
    waves: [
      ['bone_guard', 'bone_guard', 'ruin_archer', 'ruin_archer'],
      ['storm_cultist', 'storm_cultist', 'bone_guard'],
      [boss('storm_tyrant'), guard('bone_guard'), guard('bone_guard'), guard('ruin_archer'), guard('storm_cultist')],
    ],
  }),
  createStageEncounter({
    id: 'void_garden:approach', displayName: '潛獵初現', challengeTags: voidTags,
    waves: [['grave_sneak'], ['void_stalker'], ['void_stalker', 'spore_witch']],
  }),
  createStageEncounter({
    id: 'void_garden:battle-path', displayName: '雙重潛獵', challengeTags: voidTags,
    waves: [['void_stalker', 'void_stalker'], ['void_stalker', 'void_stalker', 'spore_witch']],
  }),
  createStageEncounter({
    id: 'void_garden:second-line', displayName: '花園錯位', challengeTags: voidTags,
    waves: [
      ['bone_guard', 'spore_witch'],
      ['void_stalker', 'void_stalker'],
      ['bone_guard', 'void_stalker', 'void_stalker', 'blood_acolyte'],
    ],
  }),
  createStageEncounter({
    id: 'void_garden:elite-shortcut', displayName: '重甲潛獵', challengeTags: voidTags,
    waves: [
      ['void_stalker', 'void_stalker'],
      ['crystal_golem', 'void_stalker'],
      [elite('void_stalker'), 'spore_witch', 'bone_guard'],
    ],
  }),
  createStageEncounter({
    id: 'void_garden:deep-line', displayName: '深園再生', challengeTags: voidTags,
    waves: [
      ['bone_guard', 'spore_witch'],
      ['bone_guard', 'bone_guard', 'void_stalker', 'void_stalker', 'blood_acolyte'],
    ],
  }),
  createStageEncounter({
    id: 'void_garden:last-line', displayName: '決戰花叢', challengeTags: voidTags,
    waves: [
      ['grave_sneak', 'grave_sneak', 'spore_witch'],
      ['bone_guard', 'bone_guard', 'blood_acolyte'],
      ['void_stalker', 'void_stalker', 'bone_guard', 'spore_witch', optionalMook('grave_sneak')],
    ],
  }),
  createStageEncounter({
    id: 'void_garden:elite', displayName: '花母親衛', challengeTags: voidTags,
    waves: [
      ['void_stalker', 'void_stalker'],
      ['crystal_golem', 'blood_acolyte'],
      [elite('void_stalker'), 'bone_guard', 'spore_witch'],
    ],
  }),
  createStageEncounter({
    id: 'void_garden:boss', displayName: '虛空花群', challengeTags: voidTags,
    waves: [
      ['void_stalker', 'void_stalker', 'spore_witch'],
      ['bone_guard', 'bone_guard', 'blood_acolyte'],
      [boss('void_bloom'), guard('void_stalker'), guard('grave_sneak'), guard('grave_sneak'), guard('spore_witch')],
    ],
  }),
] as const
