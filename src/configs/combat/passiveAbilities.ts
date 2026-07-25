export const PASSIVE_ABILITIES = [
  {
    id: 'precision_calibration',
    displayName: '精密校準',
    iconId: 'precision_calibration',
    effect: {
      type: 'active_skill_damage_multiplier',
      multiplier: 1.12,
    },
  },
  {
    id: 'robust_physique',
    displayName: '強健體魄',
    iconId: 'robust_physique',
    effect: {
      type: 'max_health_multiplier',
      multiplier: 1.15,
    },
  },
  {
    id: 'skilled_hands',
    displayName: '熟練雙手',
    iconId: 'skilled_hands',
    effect: {
      type: 'attack_speed_multiplier',
      multiplier: 1.1,
    },
  },
  {
    id: 'iron_stance',
    displayName: '鐵壁姿態',
    iconId: 'iron_stance',
    effect: {
      type: 'defense_multiplier',
      multiplier: 1.15,
    },
  },
  {
    id: 'light_step',
    displayName: '輕盈步伐',
    iconId: 'light_step',
    effect: {
      type: 'movement_speed_multiplier',
      multiplier: 1.12,
    },
  },
  {
    id: 'calm_focus',
    displayName: '沉著專注',
    iconId: 'calm_focus',
    effect: {
      type: 'active_skill_cooldown_multiplier',
      multiplier: 0.92,
    },
  },
] as const

export type PassiveAbilityConfig = (typeof PASSIVE_ABILITIES)[number]
export type PassiveAbilityId = PassiveAbilityConfig['id']
