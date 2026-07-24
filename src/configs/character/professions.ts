export const PROFESSIONS = [
  {
    id: 'engineer',
    displayName: '工程師',
    baseDuesPerSecond: 3,
  },
  {
    id: 'teacher',
    displayName: '教師',
    baseDuesPerSecond: 2,
  },
  {
    id: 'doctor',
    displayName: '醫師',
    baseDuesPerSecond: 2,
  },
  {
    id: 'chef',
    displayName: '廚師',
    baseDuesPerSecond: 2,
  },
  {
    id: 'carpenter',
    displayName: '木匠',
    baseDuesPerSecond: 3,
  },
  {
    id: 'merchant',
    displayName: '商販',
    baseDuesPerSecond: 4,
  },
  {
    id: 'hunter',
    displayName: '獵人',
    baseDuesPerSecond: 3,
  },
  {
    id: 'journalist',
    displayName: '記者',
    baseDuesPerSecond: 2,
  },
] as const

export type ProfessionConfig = (typeof PROFESSIONS)[number]
export type ProfessionId = ProfessionConfig['id']
