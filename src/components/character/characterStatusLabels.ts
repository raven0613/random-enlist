import type {
  CharacterStatus,
} from '../../service/character/characterTypes.ts'

export const CHARACTER_STATUS_LABELS: Readonly<
  Record<CharacterStatus, string>
> = {
  candidate: '候選',
  idle: '閒置',
  working: '工作中',
  fighting: '戰鬥中',
  reserve: '候補',
  training: '訓練中',
  dispatching: '派遣中',
  preparing_fusion: '合成準備',
  recovering: '休養中',
  champion_member: '冠軍隊成員',
}
