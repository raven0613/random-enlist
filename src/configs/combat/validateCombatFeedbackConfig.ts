import type {
  ActiveSkillConfig,
  ActiveSkillEffectDefinition,
} from './activeSkills.ts'
import type {
  CombatFeedbackConfig,
} from './combatFeedback.ts'

function assertFiniteInRange(
  value: number,
  minimum: number,
  maximum: number,
  path: string,
): void {
  if (
    !Number.isFinite(value)
    || value < minimum
    || value > maximum
  ) {
    throw new Error(
      `${path} must be finite and between `
      + `${minimum} and ${maximum}`,
    )
  }
}

function assertPositive(
  value: number,
  path: string,
): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${path} must be finite and positive`)
  }
}

function canEffectCauseDamage(
  effect: ActiveSkillEffectDefinition,
): boolean {
  switch (effect.type) {
    case 'damage':
    case 'consume_statuses_for_damage':
    case 'create_damage_area':
      return true
    case 'forced_displacement':
      return effect.collisionDamage !== undefined
    case 'apply_status':
      return effect.status.payload.type === 'periodic_damage'
    default:
      return false
  }
}

export function validateCombatFeedbackConfig(
  config: CombatFeedbackConfig,
  activeSkills: readonly ActiveSkillConfig[],
): void {
  if (
    config.font.bitmapFontName.trim().length === 0
    || config.font.family.trim().length === 0
  ) {
    throw new Error('Combat text font names cannot be empty')
  }

  for (const digit of '0123456789') {
    if (!config.font.characters.includes(digit)) {
      throw new Error(
        `font.characters must include digit ${digit}`,
      )
    }
  }

  for (const [path, color] of [
    ['colors.basicAttack', config.colors.basicAttack],
    [
      'colors.activeSkillFallback',
      config.colors.activeSkillFallback,
    ],
    [
      'colors.passiveAbilityFallback',
      config.colors.passiveAbilityFallback,
    ],
    ['colors.systemFallback', config.colors.systemFallback],
    ...Object.entries(config.colors.activeSkills).map(
      ([id, value]) => [`colors.activeSkills.${id}`, value] as const,
    ),
    ...Object.entries(config.colors.passiveAbilities).map(
      ([id, value]) => [
        `colors.passiveAbilities.${id}`,
        value,
      ] as const,
    ),
  ] as const) {
    assertFiniteInRange(color, 0, 0xffffff, path)

    if (!Number.isInteger(color)) {
      throw new Error(`${path} must be an integer`)
    }
  }

  const { animation } = config

  assertPositive(animation.totalSeconds, 'animation.totalSeconds')
  assertPositive(animation.impactSeconds, 'animation.impactSeconds')
  assertPositive(
    animation.settleEndSeconds,
    'animation.settleEndSeconds',
  )

  if (
    animation.impactSeconds >= animation.settleEndSeconds
    || animation.settleEndSeconds >= animation.totalSeconds
  ) {
    throw new Error(
      'animation stages must be ordered before totalSeconds',
    )
  }

  for (const [path, value] of [
    ['font.atlasFontSize', config.font.atlasFontSize],
    ['font.resolution', config.font.resolution],
    ['font.padding', config.font.padding],
    ['font.strokeWidth', config.font.strokeWidth],
    ['animation.startScale', animation.startScale],
    ['animation.impactPeakScale', animation.impactPeakScale],
    ['animation.settleScale', animation.settleScale],
    [
      'heavyDamage.targetMaximumHealthRatio',
      config.heavyDamage.targetMaximumHealthRatio,
    ],
    [
      'heavyDamage.fontSizeMultiplier',
      config.heavyDamage.fontSizeMultiplier,
    ],
    [
      'heavyDamage.peakScaleMultiplier',
      config.heavyDamage.peakScaleMultiplier,
    ],
    [
      'sustained.fontSizeMultiplier',
      config.sustained.fontSizeMultiplier,
    ],
    [
      'sustained.mergeWindowSeconds',
      config.sustained.mergeWindowSeconds,
    ],
    ...Object.entries(config.fontSizes).map(
      ([name, value]) => [`fontSizes.${name}`, value] as const,
    ),
  ] as const) {
    assertPositive(value, path)
  }

  for (const [path, alpha] of [
    ['baseAlpha', config.baseAlpha],
    ['animation.startAlpha', animation.startAlpha],
    ['animation.endAlpha', animation.endAlpha],
    [
      'sustained.alphaMultiplier',
      config.sustained.alphaMultiplier,
    ],
  ] as const) {
    assertFiniteInRange(alpha, 0, 1, path)
  }

  for (const [path, value] of [
    ['animation.risePixels', animation.risePixels],
    [
      'animation.horizontalImpulsePixels',
      animation.horizontalImpulsePixels,
    ],
    [
      'layout.horizontalSlotOffsetPixels',
      config.layout.horizontalSlotOffsetPixels,
    ],
    [
      'layout.verticalSlotOffsetPixels',
      config.layout.verticalSlotOffsetPixels,
    ],
    [
      'layout.targetAnchorOffsetPixels',
      config.layout.targetAnchorOffsetPixels,
    ],
  ] as const) {
    assertFiniteInRange(
      value,
      0,
      Number.MAX_SAFE_INTEGER,
      path,
    )
  }

  for (const [path, limit] of [
    ['limits.maximumPerTarget', config.limits.maximumPerTarget],
    ['limits.maximumGlobal', config.limits.maximumGlobal],
  ] as const) {
    assertPositive(limit, path)

    if (!Number.isSafeInteger(limit)) {
      throw new Error(`${path} must be a safe integer`)
    }
  }

  if (
    config.limits.maximumPerTarget
    > config.limits.maximumGlobal
  ) {
    throw new Error(
      'maximumPerTarget cannot exceed maximumGlobal',
    )
  }

  for (const skill of activeSkills) {
    if (
      skill.base.effects.some(canEffectCauseDamage)
      && config.colors.activeSkills[skill.id] === undefined
    ) {
      throw new Error(
        `Damage skill ${skill.id} requires an explicit color`,
      )
    }
  }
}
