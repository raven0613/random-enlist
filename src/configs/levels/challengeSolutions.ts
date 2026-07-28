import type {
  MonsterChallengeRole,
} from '../combat/monsters.ts'

export const LEVEL_CHALLENGE_SOLUTIONS = {
  frontline: [
    '位移或突進改變接敵順序',
    '範圍壓力同時傷害前後排',
    '提高耐久後穩定處理前排',
  ],
  backline: [
    '遠程火力直接施壓後排',
    '突進或位移縮短接敵時間',
    '承受前期輸出後先清除前排',
  ],
  swarm: [
    '範圍傷害快速減員',
    '控制敵群後逐步處理',
    '以治療與耐久撐過數量高峰',
  ],
  burst: [
    '控制施放節奏',
    '生命、護盾或防禦承受高峰',
    '治療在爆發後完成救援',
  ],
  sustain: [
    '集中火力建立首次減員',
    '持續傷害維持壓力',
    '以更穩定的續戰效率取勝',
  ],
  control: [
    '控制敵方施法者降低覆蓋率',
    '調整站位減少同時受影響成員',
    '提高耐久承受控制空窗',
  ],
  positioning: [
    '改變初始站位保護脆弱成員',
    '擊退或控制快速處理切入者',
    '提高單體輸出縮短威脅時間',
  ],
  single_target: [
    '單體爆發快速壓低生命',
    '持續傷害提高長戰效率',
    '治療與防護維持穩定輸出時間',
  ],
} as const satisfies Readonly<
  Record<MonsterChallengeRole, readonly string[]>
>
