import type {
  FinalMissionConfig,
  LevelStageBlueprint,
  StageNodeEncounterConfig,
} from '../../service/levels/levelTypes.ts'

function bindNodeEncounters(
  stageId: string,
  nodeIds: readonly string[],
): readonly StageNodeEncounterConfig[] {
  return nodeIds.map((nodeId) => ({
    nodeId,
    encounterTemplateId: `${stageId}:${nodeId}`,
  }))
}

export const LEVEL_STAGE_BLUEPRINTS = [
  {
    id: 'skeleton_forest',
    displayName: '骷髏之森',
    description: '森林裡有持盾的枯骨衛士與持弓的遺跡弓手，骸骨守林者會衝撞靠近者。',
    difficulty: 'low',
    challengeTags: ['frontline', 'backline'],
    rewardLabel: '防衛訓練',
    completionMoney: 120,
    routeTemplateIds: ['low_diamond'],
    nodeEncounters: bindNodeEncounters('skeleton_forest', [
      'approach', 'danger-path', 'inner-line', 'boss',
    ]),
  },
  {
    id: 'goblin_graveyard',
    displayName: '哥布林墳場',
    description: '小型敵人多、移動快，會從不同距離湧入。',
    difficulty: 'low',
    challengeTags: ['swarm', 'positioning'],
    rewardLabel: '招募情報',
    completionMoney: 120,
    routeTemplateIds: ['low_diamond'],
    nodeEncounters: bindNodeEncounters('goblin_graveyard', [
      'approach', 'danger-path', 'inner-line', 'boss',
    ]),
  },
  {
    id: 'moss_marsh',
    displayName: '苔蘚沼澤',
    description: '沼澤裡聚集成群苔原史萊姆，孢子巫婆會治療受傷的同伴。',
    difficulty: 'low',
    challengeTags: ['swarm', 'sustain'],
    rewardLabel: '野外補給',
    completionMoney: 120,
    routeTemplateIds: ['low_diamond'],
    nodeEncounters: bindNodeEncounters('moss_marsh', [
      'approach', 'danger-path', 'inner-line', 'boss',
    ]),
  },
  {
    id: 'ironfang_pass',
    displayName: '鐵牙隘口',
    description: '隘口有體型龐大的鐵牙巨豬與動作迅速的墓穴鬼祟者。',
    difficulty: 'medium',
    challengeTags: ['frontline', 'positioning'],
    rewardLabel: '鍛造素材',
    completionMoney: 180,
    routeTemplateIds: ['medium_diamond'],
    nodeEncounters: bindNodeEncounters('ironfang_pass', [
      'approach', 'assault-path', 'crossroad', 'elite', 'boss',
    ]),
  },
  {
    id: 'ember_ruins',
    displayName: '餘燼遺跡',
    description: '餘燼薩滿會投出爆裂火球，風暴信徒會發射連鎖電弧。',
    difficulty: 'medium',
    challengeTags: ['burst', 'backline'],
    rewardLabel: '技能研究',
    completionMoney: 180,
    routeTemplateIds: ['medium_diamond'],
    nodeEncounters: bindNodeEncounters('ember_ruins', [
      'approach', 'assault-path', 'crossroad', 'elite', 'boss',
    ]),
  },
  {
    id: 'whisper_mine',
    displayName: '低語礦坑',
    description: '礦晶魔像移動緩慢且體型龐大，裂風洞蝠會快速撲近。',
    difficulty: 'medium',
    challengeTags: ['single_target', 'control'],
    rewardLabel: '稀有礦材',
    completionMoney: 180,
    routeTemplateIds: ['medium_diamond'],
    nodeEncounters: bindNodeEncounters('whisper_mine', [
      'approach', 'assault-path', 'crossroad', 'elite', 'boss',
    ]),
  },
  {
    id: 'bloodmoon_chapel',
    displayName: '血月禮拜堂',
    description: '血月侍祭會治療受傷同伴，餘燼薩滿會投出爆裂火球。',
    difficulty: 'high',
    challengeTags: ['sustain', 'burst'],
    rewardLabel: '禁忌儀式',
    completionMoney: 250,
    routeTemplateIds: ['high_double_diamond'],
    nodeEncounters: bindNodeEncounters('bloodmoon_chapel', [
      'approach', 'battle-path', 'second-line', 'elite-shortcut',
      'deep-line', 'last-line', 'elite', 'boss',
    ]),
  },
  {
    id: 'stormwatch_fortress',
    displayName: '風暴瞭望堡',
    description: '堡內有持弓的遺跡弓手，以及會發射連鎖電弧的風暴信徒。',
    difficulty: 'high',
    challengeTags: ['control', 'backline'],
    rewardLabel: '戰術圖譜',
    completionMoney: 250,
    routeTemplateIds: ['high_double_diamond'],
    nodeEncounters: bindNodeEncounters('stormwatch_fortress', [
      'approach', 'battle-path', 'second-line', 'elite-shortcut',
      'deep-line', 'last-line', 'elite', 'boss',
    ]),
  },
  {
    id: 'void_garden',
    displayName: '虛空花園',
    description: '虛空潛獵者會高速穿梭，孢子巫婆與血月侍祭會治療受傷同伴。',
    difficulty: 'high',
    challengeTags: ['positioning', 'sustain'],
    rewardLabel: '虛空樣本',
    completionMoney: 250,
    routeTemplateIds: ['high_double_diamond'],
    nodeEncounters: bindNodeEncounters('void_garden', [
      'approach', 'battle-path', 'second-line', 'elite-shortcut',
      'deep-line', 'last-line', 'elite', 'boss',
    ]),
  },
] as const satisfies readonly LevelStageBlueprint[]

export const DEFAULT_FINAL_MISSION = {
  id: 'defeat_ash_demon_king',
  displayName: '討伐灰燼魔王',
  description: '突破魔王城，擊敗灰燼魔王瓦爾戈。',
  stageDisplayName: '魔王城',
  stageDescription: '城內可見持盾魔物、會投出火球的薩滿，以及能治療同伴的侍祭。',
  routeTemplateId: 'final_castle',
  nodeEncounters: bindNodeEncounters('defeat_ash_demon_king', [
    'gate', 'barracks', 'courtyard', 'gallery', 'archive',
    'chapel', 'spire', 'war-room', 'throne-guard', 'boss',
  ]),
  challengeTags: ['frontline', 'burst', 'sustain'],
  completionMoney: 0,
} as const satisfies FinalMissionConfig
