import type {
  RouteTemplate,
} from '../../../service/levels/levelTypes.ts'

export const ROUND_LEVEL_V1_ROUTES = [
  {
    id: 'low_diamond', difficulty: 'low', entryNodeId: 'approach', bossNodeId: 'boss',
    nodes: [
      { id: 'approach', type: 'combat', threatDepth: 0, displayName: '外圍遭遇', description: '敵方先遣隊守住入口。', nextNodeIds: ['safe-path', 'danger-path'] },
      { id: 'safe-path', type: 'event', displayName: '隱蔽小徑', description: '繞過危險地帶，重新確認前方情報。', nextNodeIds: ['inner-line'] },
      { id: 'danger-path', type: 'elite', threatDepth: 2, displayName: '危險捷徑', description: '擊破較強守軍，換取一次額外遠征強化。', nextNodeIds: ['inner-line'] },
      { id: 'inner-line', type: 'combat', threatDepth: 3, displayName: '核心守軍', description: '區域 Boss 前的最後一道防線。', nextNodeIds: ['boss'] },
      { id: 'boss', type: 'boss', threatDepth: 4, displayName: '區域 Boss', description: '擊敗此地點的統治者。', nextNodeIds: [] },
    ],
  },
  {
    id: 'medium_diamond', difficulty: 'medium', entryNodeId: 'approach', bossNodeId: 'boss',
    nodes: [
      { id: 'approach', type: 'combat', threatDepth: 0, displayName: '巡邏線', description: '突破外圍巡邏。', nextNodeIds: ['supply-path', 'assault-path'] },
      { id: 'supply-path', type: 'treasure', displayName: '遺落補給', description: '取得情報並避開一場交戰。', nextNodeIds: ['crossroad'] },
      { id: 'assault-path', type: 'combat', threatDepth: 2, displayName: '正面突擊', description: '以額外戰鬥換取一次遠征強化。', nextNodeIds: ['crossroad'] },
      { id: 'crossroad', type: 'combat', threatDepth: 3, displayName: '交叉火線', description: '敵方不同角色開始互相掩護。', nextNodeIds: ['inner-event'] },
      { id: 'inner-event', type: 'event', displayName: '殘留痕跡', description: '沿途痕跡逐漸顯露 Boss 的行動方式。', nextNodeIds: ['elite'] },
      { id: 'elite', type: 'elite', threatDepth: 5, displayName: '菁英守門者', description: '另一類敵人加入，與原有守軍互相掩護。', nextNodeIds: ['boss'] },
      { id: 'boss', type: 'boss', threatDepth: 6, displayName: '區域 Boss', description: '擊敗此地點的統治者。', nextNodeIds: [] },
    ],
  },
  {
    id: 'high_double_diamond', difficulty: 'high', entryNodeId: 'approach', bossNodeId: 'boss',
    nodes: [
      { id: 'approach', type: 'combat', threatDepth: 0, displayName: '高危外圍', description: '高威脅敵軍從入口開始施壓。', nextNodeIds: ['scout-path', 'battle-path'] },
      { id: 'scout-path', type: 'event', displayName: '偵查路線', description: '避戰並確認內部配置。', nextNodeIds: ['second-line'] },
      { id: 'battle-path', type: 'combat', threatDepth: 2, displayName: '強攻路線', description: '承受額外壓力換取遠征強化。', nextNodeIds: ['second-line'] },
      { id: 'second-line', type: 'combat', threatDepth: 3, displayName: '第二防線', description: '敵方站位與角色分工更加完整。', nextNodeIds: ['supply', 'elite-shortcut'] },
      { id: 'supply', type: 'treasure', displayName: '隱藏補給', description: '選擇較穩定的路線。', nextNodeIds: ['deep-line'] },
      { id: 'elite-shortcut', type: 'elite', threatDepth: 5, displayName: '菁英捷徑', description: '挑戰菁英以取得額外遠征強化。', nextNodeIds: ['deep-line'] },
      { id: 'deep-line', type: 'combat', threatDepth: 6, displayName: '深處守軍', description: '敵方的速度、體型與攻擊距離開始互相配合。', nextNodeIds: ['last-line'] },
      { id: 'last-line', type: 'combat', threatDepth: 7, displayName: '決戰前線', description: 'Boss 前最後一次一般遭遇。', nextNodeIds: ['elite'] },
      { id: 'elite', type: 'elite', threatDepth: 8, displayName: '親衛隊', description: 'Boss 的核心分工提前出現。', nextNodeIds: ['boss'] },
      { id: 'boss', type: 'boss', threatDepth: 9, displayName: '區域 Boss', description: '擊敗此地點的統治者。', nextNodeIds: [] },
    ],
  },
  {
    id: 'final_castle', difficulty: 'final', entryNodeId: 'gate', bossNodeId: 'boss',
    nodes: [
      { id: 'gate', type: 'combat', threatDepth: 0, displayName: '魔城大門', description: '突破魔王城外門。', nextNodeIds: ['barracks', 'drain'] },
      { id: 'barracks', type: 'elite', threatDepth: 1, displayName: '禁衛營', description: '強攻禁衛軍駐地。', nextNodeIds: ['courtyard'] },
      { id: 'drain', type: 'event', displayName: '地下水道', description: '繞行但放棄一次戰鬥強化。', nextNodeIds: ['courtyard'] },
      { id: 'courtyard', type: 'combat', threatDepth: 3, displayName: '焦黑中庭', description: '敵軍形成完整前後排。', nextNodeIds: ['gallery'] },
      { id: 'gallery', type: 'combat', threatDepth: 4, displayName: '王族長廊', description: '突進者與遠程守軍交替施壓。', nextNodeIds: ['archive'] },
      { id: 'archive', type: 'combat', threatDepth: 5, displayName: '禁忌書庫', description: '施法者從後排累積壓力。', nextNodeIds: ['armory', 'chapel'] },
      { id: 'armory', type: 'treasure', displayName: '封存軍械庫', description: '選擇較安全的整備路線。', nextNodeIds: ['spire'] },
      { id: 'chapel', type: 'elite', threatDepth: 7, displayName: '灰燼禮拜堂', description: '擊破祭司取得額外強化。', nextNodeIds: ['spire'] },
      { id: 'spire', type: 'combat', threatDepth: 8, displayName: '燃燒尖塔', description: '範圍爆發與前排阻擋同時出現。', nextNodeIds: ['war-room'] },
      { id: 'war-room', type: 'combat', threatDepth: 9, displayName: '魔軍議事廳', description: '不同體型與攻擊距離的敵軍在王座前會合。', nextNodeIds: ['throne-guard'] },
      { id: 'throne-guard', type: 'elite', threatDepth: 10, displayName: '王座親衛', description: '親衛以厚實前排掩護後方施法者。', nextNodeIds: ['boss'] },
      { id: 'boss', type: 'boss', threatDepth: 11, displayName: '灰燼王座', description: '討伐本輪最終 Boss。', nextNodeIds: [] },
    ],
  },
] as const satisfies readonly RouteTemplate[]
