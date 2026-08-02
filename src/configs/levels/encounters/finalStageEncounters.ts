import {
  boss,
  createStageEncounter,
  elite,
  guard,
} from './createStageEncounter.ts'

const finalTags = ['frontline', 'burst', 'sustain'] as const

export const FINAL_STAGE_ENCOUNTERS = [
  createStageEncounter({
    id: 'defeat_ash_demon_king:gate', displayName: '魔城大門守軍', challengeTags: finalTags,
    waves: [
      ['bone_guard', 'bone_guard'],
      ['bone_guard', 'bone_guard', 'bone_guard', 'iron_tusk'],
    ],
  }),
  createStageEncounter({
    id: 'defeat_ash_demon_king:barracks', displayName: '禁衛營混編', challengeTags: finalTags,
    waves: [
      ['bone_guard', 'bone_guard', 'bone_guard'],
      ['iron_tusk', 'iron_tusk', 'bone_guard'],
      [elite('iron_tusk'), 'crystal_golem', 'bone_guard', 'bone_guard'],
    ],
  }),
  createStageEncounter({
    id: 'defeat_ash_demon_king:courtyard', displayName: '中庭前後排', challengeTags: finalTags,
    waves: [
      ['bone_guard', 'bone_guard', 'ruin_archer'],
      ['iron_tusk', 'bone_guard', 'bone_guard', 'ruin_archer', 'ruin_archer', 'ember_shaman'],
    ],
  }),
  createStageEncounter({
    id: 'defeat_ash_demon_king:gallery', displayName: '長廊穿插', challengeTags: finalTags,
    waves: [
      ['grave_sneak', 'grave_sneak', 'ruin_archer'],
      ['bone_guard', 'void_stalker', 'void_stalker', 'ruin_archer', 'ruin_archer'],
    ],
  }),
  createStageEncounter({
    id: 'defeat_ash_demon_king:archive', displayName: '書庫施法群', challengeTags: finalTags,
    waves: [
      ['ember_shaman', 'ember_shaman', 'bone_guard'],
      ['bone_guard', 'bone_guard', 'ember_shaman', 'ember_shaman', 'storm_cultist', 'storm_cultist'],
    ],
  }),
  createStageEncounter({
    id: 'defeat_ash_demon_king:chapel', displayName: '灰燼祭司', challengeTags: finalTags,
    waves: [
      ['bone_guard', 'bone_guard', 'blood_acolyte'],
      ['ember_shaman', 'ember_shaman', 'blood_acolyte'],
      [elite('blood_acolyte'), 'bone_guard', 'bone_guard', 'ember_shaman'],
    ],
  }),
  createStageEncounter({
    id: 'defeat_ash_demon_king:spire', displayName: '尖塔爆裂防線', challengeTags: finalTags,
    waves: [
      ['bone_guard', 'bone_guard', 'ember_shaman'],
      ['iron_tusk', 'crystal_golem', 'bone_guard', 'ember_shaman', 'ember_shaman'],
    ],
  }),
  createStageEncounter({
    id: 'defeat_ash_demon_king:war-room', displayName: '魔軍全兵種', challengeTags: finalTags,
    waves: [
      ['bone_guard', 'bone_guard', 'ruin_archer', 'ruin_archer'],
      ['void_stalker', 'void_stalker', 'blood_acolyte'],
      ['iron_tusk', 'bone_guard', 'ember_shaman', 'storm_cultist'],
    ],
  }),
  createStageEncounter({
    id: 'defeat_ash_demon_king:throne-guard', displayName: '王座親衛', challengeTags: finalTags,
    waves: [
      ['crystal_golem', 'bone_guard', 'bone_guard'],
      ['ember_shaman', 'ember_shaman', 'storm_cultist'],
      ['iron_tusk', 'blood_acolyte', 'bone_guard', 'bone_guard'],
      [elite('bone_guard'), 'bone_guard', 'ember_shaman', 'ember_shaman'],
    ],
    waveIntervalSeconds: 7,
  }),
  createStageEncounter({
    id: 'defeat_ash_demon_king:boss', displayName: '灰燼王座總攻', challengeTags: finalTags,
    waves: [
      [guard('bone_guard'), guard('bone_guard'), guard('ember_shaman')],
      [guard('iron_tusk'), guard('blood_acolyte'), guard('storm_cultist')],
      [boss('ash_demon_king'), guard('bone_guard'), guard('bone_guard')],
      [guard('ember_shaman'), guard('ember_shaman')],
    ],
    waveIntervalSeconds: 7,
  }),
] as const
