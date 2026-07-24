export const ACTIVE_SKILLS = [
  {
    id: 'arc_cannon',
    displayName: '電弧砲',
    cooldownSeconds: 8,
    effect: {
      type: 'damage',
      damageMultiplier: 1.8,
    },
  },
  {
    id: 'emergency_heal',
    displayName: '緊急治療',
    cooldownSeconds: 10,
    effect: {
      type: 'heal_lowest_health_ally',
      maxHealthRatio: 0.25,
    },
  },
  {
    id: 'shield_bash',
    displayName: '盾牌衝擊',
    cooldownSeconds: 9,
    effect: {
      type: 'damage_and_stun',
      damageMultiplier: 1.2,
      stunSeconds: 1,
    },
  },
  {
    id: 'gale_arrow',
    displayName: '疾風箭',
    cooldownSeconds: 7,
    effect: {
      type: 'damage_and_knockback',
      damageMultiplier: 1,
      knockbackDistance: 2,
    },
  },
  {
    id: 'explosive_fireball',
    displayName: '爆裂火球',
    cooldownSeconds: 10,
    effect: {
      type: 'area_damage',
      damageMultiplier: 1.5,
      areaRadius: 2,
    },
  },
  {
    id: 'rallying_call',
    displayName: '集結號令',
    cooldownSeconds: 12,
    effect: {
      type: 'team_attack_buff',
      attackMultiplier: 1.15,
      durationSeconds: 5,
    },
  },
] as const

export type ActiveSkillConfig = (typeof ACTIVE_SKILLS)[number]
export type ActiveSkillId = ActiveSkillConfig['id']
