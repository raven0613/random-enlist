export const BASIC_ATTACKS = [
  {
    id: 'slash',
    displayName: '斬擊',
    delivery: 'melee',
    target: 'single',
    damageMultiplier: 1,
    range: 1.2,
  },
  {
    id: 'piercing_shot',
    displayName: '穿刺射擊',
    delivery: 'ranged',
    target: 'single',
    damageMultiplier: 0.9,
    range: 6,
  },
  {
    id: 'magic_bolt',
    displayName: '魔力彈',
    delivery: 'ranged',
    target: 'single',
    damageMultiplier: 0.95,
    range: 5,
  },
  {
    id: 'heavy_hammer',
    displayName: '重槌',
    delivery: 'melee',
    target: 'single',
    damageMultiplier: 1.2,
    range: 1,
  },
] as const

export type BasicAttackConfig = (typeof BASIC_ATTACKS)[number]
export type BasicAttackId = BasicAttackConfig['id']
