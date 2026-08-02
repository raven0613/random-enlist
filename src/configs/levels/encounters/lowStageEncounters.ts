import {
  boss,
  createStageEncounter,
  elite,
  guard,
  optionalMook,
} from './createStageEncounter.ts'

const skeletonTags = ['frontline', 'backline'] as const
const goblinTags = ['swarm', 'positioning'] as const
const mossTags = ['swarm', 'sustain'] as const

export const LOW_STAGE_ENCOUNTERS = [
  createStageEncounter({
    id: 'skeleton_forest:approach', displayName: '盾兵與弓手', challengeTags: skeletonTags,
    waves: [
      ['bone_guard', 'bone_guard'],
      ['bone_guard', 'bone_guard', 'ruin_archer'],
    ],
  }),
  createStageEncounter({
    id: 'skeleton_forest:danger-path', displayName: '交錯盾線', challengeTags: skeletonTags,
    waves: [
      ['bone_guard', 'bone_guard'],
      [elite('bone_guard'), 'ruin_archer'],
      ['bone_guard', 'bone_guard', 'ruin_archer', 'ruin_archer'],
    ],
  }),
  createStageEncounter({
    id: 'skeleton_forest:inner-line', displayName: '密集盾陣', challengeTags: skeletonTags,
    waves: [
      ['bone_guard', 'ruin_archer'],
      ['bone_guard', 'bone_guard', 'bone_guard', 'ruin_archer', 'ruin_archer'],
    ],
  }),
  createStageEncounter({
    id: 'skeleton_forest:boss', displayName: '守林者盾陣', challengeTags: skeletonTags,
    waves: [
      ['bone_guard', 'bone_guard', 'ruin_archer'],
      [boss('bone_warden'), guard('bone_guard')],
      [guard('bone_guard'), guard('ruin_archer'), guard('ruin_archer')],
    ],
  }),
  createStageEncounter({
    id: 'goblin_graveyard:approach', displayName: '墳場小群', challengeTags: goblinTags,
    waves: [
      ['moss_slime', 'moss_slime', 'moss_slime', 'moss_slime'],
      ['moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'cave_bat'],
    ],
  }),
  createStageEncounter({
    id: 'goblin_graveyard:danger-path', displayName: '快速增援', challengeTags: goblinTags,
    waves: [
      ['moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime'],
      ['moss_slime', 'moss_slime', 'cave_bat', 'cave_bat', 'cave_bat'],
      ['moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'grave_sneak', 'grave_sneak'],
    ],
  }),
  createStageEncounter({
    id: 'goblin_graveyard:inner-line', displayName: '兩段密集突襲', challengeTags: goblinTags,
    waves: [
      ['moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'cave_bat'],
      ['moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'grave_sneak', 'grave_sneak', optionalMook('moss_slime', 'cave_bat')],
    ],
  }),
  createStageEncounter({
    id: 'goblin_graveyard:boss', displayName: '喚骨王輪番進攻', challengeTags: goblinTags,
    waves: [
      ['moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime'],
      ['cave_bat', 'cave_bat', 'cave_bat', 'grave_sneak'],
      [boss('goblin_bonecaller'), guard('grave_sneak')],
      [guard('moss_slime'), guard('moss_slime'), guard('moss_slime'), guard('moss_slime'), guard('moss_slime')],
    ],
  }),
  createStageEncounter({
    id: 'moss_marsh:approach', displayName: '沼澤滋生', challengeTags: mossTags,
    waves: [
      ['moss_slime', 'moss_slime', 'moss_slime', 'moss_slime'],
      ['moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'spore_witch'],
    ],
  }),
  createStageEncounter({
    id: 'moss_marsh:danger-path', displayName: '孢子續戰', challengeTags: mossTags,
    waves: [
      ['moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime'],
      ['moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'spore_witch'],
      ['moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'spore_witch', 'spore_witch'],
    ],
  }),
  createStageEncounter({
    id: 'moss_marsh:inner-line', displayName: '再生群落', challengeTags: mossTags,
    waves: [
      ['moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'spore_witch'],
      ['moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'spore_witch', optionalMook('moss_slime')],
    ],
  }),
  createStageEncounter({
    id: 'moss_marsh:boss', displayName: '泥沼群落', challengeTags: mossTags,
    waves: [
      ['moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime'],
      ['moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'moss_slime', 'spore_witch'],
      [boss('mire_colossus'), guard('spore_witch'), guard('moss_slime'), guard('moss_slime'), guard('moss_slime'), guard('moss_slime')],
    ],
  }),
] as const
