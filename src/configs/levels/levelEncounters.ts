import type {
  LevelEncounterTemplate,
} from '../../service/levels/levelTypes.ts'

export const LEVEL_ENCOUNTER_TEMPLATES = [
  {
    id: 'slime_swarm',
    displayName: '蔓生群落',
    allowedNodeTypes: ['combat', 'elite'],
    challengeTags: ['swarm'],
    slots: [
      { monsterIds: ['moss_slime'], positionRatio: 0.12 },
      { monsterIds: ['moss_slime', 'cave_bat'], positionRatio: 0.32 },
      { monsterIds: ['moss_slime'], positionRatio: 0.55 },
      { monsterIds: ['moss_slime', 'spore_witch'], positionRatio: 0.82 },
    ],
  },
  {
    id: 'bone_wall',
    displayName: '骸骨盾線',
    allowedNodeTypes: ['combat', 'elite'],
    challengeTags: ['frontline', 'backline'],
    slots: [
      { monsterIds: ['bone_guard', 'iron_tusk'], positionRatio: 0.18 },
      { monsterIds: ['bone_guard'], positionRatio: 0.38 },
      { monsterIds: ['ruin_archer', 'ember_shaman'], positionRatio: 0.78 },
    ],
  },
  {
    id: 'grave_rush',
    displayName: '墓穴突襲',
    allowedNodeTypes: ['combat', 'elite'],
    challengeTags: ['positioning'],
    slots: [
      { monsterIds: ['grave_sneak', 'cave_bat'], positionRatio: 0.16 },
      { monsterIds: ['grave_sneak'], positionRatio: 0.42 },
      { monsterIds: ['ruin_archer'], positionRatio: 0.84 },
    ],
  },
  {
    id: 'shaman_guard',
    displayName: '術士護衛',
    allowedNodeTypes: ['combat', 'elite'],
    challengeTags: ['burst', 'frontline'],
    slots: [
      { monsterIds: ['iron_tusk', 'bone_guard'], positionRatio: 0.18 },
      { monsterIds: ['moss_slime', 'cave_bat'], positionRatio: 0.46 },
      { monsterIds: ['ember_shaman', 'storm_cultist'], positionRatio: 0.82 },
    ],
  },
  {
    id: 'sustained_line',
    displayName: '再生防線',
    allowedNodeTypes: ['combat', 'elite'],
    challengeTags: ['sustain', 'frontline'],
    slots: [
      { monsterIds: ['bone_guard', 'crystal_golem'], positionRatio: 0.2 },
      { monsterIds: ['iron_tusk'], positionRatio: 0.44 },
      { monsterIds: ['spore_witch', 'blood_acolyte'], positionRatio: 0.82 },
    ],
  },
  {
    id: 'storm_crossfire',
    displayName: '風暴交叉火線',
    allowedNodeTypes: ['combat', 'elite'],
    challengeTags: ['control', 'backline'],
    slots: [
      { monsterIds: ['iron_tusk', 'crystal_golem'], positionRatio: 0.16 },
      { monsterIds: ['storm_cultist'], positionRatio: 0.62 },
      { monsterIds: ['ruin_archer', 'storm_cultist'], positionRatio: 0.86 },
    ],
  },
  {
    id: 'blood_ritual',
    displayName: '血月儀式',
    allowedNodeTypes: ['combat', 'elite'],
    challengeTags: ['sustain', 'burst'],
    slots: [
      { monsterIds: ['grave_sneak', 'void_stalker'], positionRatio: 0.18 },
      { monsterIds: ['bone_guard'], positionRatio: 0.42 },
      { monsterIds: ['blood_acolyte'], positionRatio: 0.78 },
      { monsterIds: ['ember_shaman'], positionRatio: 0.9 },
    ],
  },
  {
    id: 'void_hunt',
    displayName: '虛空狩獵群',
    allowedNodeTypes: ['combat', 'elite'],
    challengeTags: ['positioning', 'burst'],
    slots: [
      { monsterIds: ['void_stalker'], positionRatio: 0.16 },
      { monsterIds: ['cave_bat', 'grave_sneak'], positionRatio: 0.34 },
      { monsterIds: ['crystal_golem'], positionRatio: 0.58 },
      { monsterIds: ['storm_cultist', 'blood_acolyte'], positionRatio: 0.86 },
    ],
  },
] as const satisfies readonly LevelEncounterTemplate[]
