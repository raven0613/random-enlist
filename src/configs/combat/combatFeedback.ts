import type {
  PassiveDamageKind,
} from './passiveAbilities.ts'

export interface CombatTextAnimationConfig {
  readonly totalSeconds: number
  readonly impactSeconds: number
  readonly settleEndSeconds: number
  readonly startScale: number
  readonly impactPeakScale: number
  readonly settleScale: number
  readonly startAlpha: number
  readonly endAlpha: number
  readonly risePixels: number
  readonly horizontalImpulsePixels: number
}

export interface CombatFeedbackConfig {
  readonly font: {
    readonly bitmapFontName: string
    readonly family: string
    readonly weight:
      | 'normal'
      | 'bold'
      | '100'
      | '200'
      | '300'
      | '400'
      | '500'
      | '600'
      | '700'
      | '800'
      | '900'
    readonly atlasFontSize: number
    readonly strokeColor: number
    readonly strokeWidth: number
    readonly characters: string
    readonly resolution: number
    readonly padding: number
  }
  readonly colors: {
    readonly basicAttack: number
    readonly activeSkillFallback: number
    readonly activeSkills: Readonly<Record<string, number>>
    readonly passiveAbilityFallback: number
    readonly passiveAbilities: Readonly<Record<string, number>>
    readonly systemFallback: number
  }
  readonly fontSizes: {
    readonly basicAttack: number
    readonly activeSkill: number
    readonly passiveAbility: number
    readonly system: number
  }
  readonly baseAlpha: number
  readonly sustained: {
    readonly fontSizeMultiplier: number
    readonly alphaMultiplier: number
    readonly mergeWindowSeconds: number
  }
  readonly heavyDamage: {
    readonly targetMaximumHealthRatio: number
    readonly fontSizeMultiplier: number
    readonly peakScaleMultiplier: number
  }
  readonly animation: CombatTextAnimationConfig
  readonly layout: {
    readonly horizontalSlotOffsetPixels: number
    readonly verticalSlotOffsetPixels: number
    readonly targetAnchorOffsetPixels: number
  }
  readonly limits: {
    readonly maximumPerTarget: number
    readonly maximumGlobal: number
  }
  readonly priorityByDamageKind:
    Readonly<Record<PassiveDamageKind, number>>
}

export const COMBAT_FEEDBACK_CONFIG = {
  font: {
    bitmapFontName: 'combat-damage-numbers',
    family: 'Arial',
    weight: '900',
    atlasFontSize: 32,
    strokeColor: 0x2b211c,
    strokeWidth: 3,
    characters: '0123456789',
    resolution: 2,
    padding: 4,
  },
  colors: {
    basicAttack: 0xf4e2bd,
    activeSkillFallback: 0xffffff,
    activeSkills: {
      arc_cannon: 0x45dcff,
      shield_bash: 0xffce55,
      expose_thrust: 0xff5f64,
      whirlwind_slash: 0xe8eef4,
      gale_arrow: 0x55e2bd,
      poison_knife: 0xb982ff,
      explosive_fireball: 0xff754f,
      tactical_mark: 0xf1b75b,
      abnormal_resonance: 0xa98cff,
    },
    passiveAbilityFallback: 0xf3cf68,
    passiveAbilities: {
      precision_calibration: 0xffdc6e,
      skilled_hands: 0xffa85c,
      victory_pursuit: 0xffc866,
    },
    systemFallback: 0xffffff,
  },
  fontSizes: {
    basicAttack: 17,
    activeSkill: 22,
    passiveAbility: 20,
    system: 18,
  },
  baseAlpha: 1,
  sustained: {
    fontSizeMultiplier: 0.82,
    alphaMultiplier: 0.78,
    mergeWindowSeconds: 0.12,
  },
  heavyDamage: {
    targetMaximumHealthRatio: 0.16,
    fontSizeMultiplier: 1.18,
    peakScaleMultiplier: 1.08,
  },
  animation: {
    totalSeconds: 0.42,
    impactSeconds: 0.07,
    settleEndSeconds: 0.17,
    startScale: 0.72,
    impactPeakScale: 1.12,
    settleScale: 1,
    startAlpha: 1,
    endAlpha: 0,
    risePixels: 18,
    horizontalImpulsePixels: 4,
  },
  layout: {
    horizontalSlotOffsetPixels: 6,
    verticalSlotOffsetPixels: 5,
    targetAnchorOffsetPixels: 24,
  },
  limits: {
    maximumPerTarget: 4,
    maximumGlobal: 64,
  },
  priorityByDamageKind: {
    basic_attack: 3,
    active_skill: 4,
    passive: 3,
    area: 1,
    periodic: 1,
  },
} as const satisfies CombatFeedbackConfig
