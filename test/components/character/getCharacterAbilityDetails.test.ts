import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ACTIVE_SKILLS,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  BASIC_ATTACKS,
} from '../../../src/configs/combat/basicAttacks.ts'
import {
  PASSIVE_ABILITIES,
} from '../../../src/configs/combat/passiveAbilities.ts'
import {
  FUSION_CONFIG,
} from '../../../src/configs/fusion/fusionConfig.ts'
import {
  formatActiveSkill,
  formatBasicAttack,
  formatPassiveAbility,
} from '../../../src/components/character/characterDisplayText.ts'
import {
  getCharacterAbilityDetails,
} from '../../../src/components/character/getCharacterAbilityDetails.ts'
import {
  getCharacterAbilityGrowth,
} from '../../../src/components/character/getCharacterAbilityGrowth.ts'
import {
  INITIAL_ABILITY_TOOLTIP_STATE,
  isAbilityTooltipVisible,
  reduceAbilityTooltipState,
} from '../../../src/components/character/abilityTooltipState.ts'
import {
  resolveActiveSkillConfig,
} from '../../../src/service/combat/skills/resolveActiveSkillConfig.ts'
import {
  resolvePassiveAbilityConfig,
} from '../../../src/service/combat/passives/resolvePassiveAbilityConfig.ts'

test('returns the three configured character abilities with shared display text', () => {
  const basicAttack = BASIC_ATTACKS[0]
  const activeSkill = ACTIVE_SKILLS[0]
  const passiveAbility = PASSIVE_ABILITIES[0]
  assert.ok(basicAttack)
  assert.ok(activeSkill)
  assert.ok(passiveAbility)

  const details = getCharacterAbilityDetails({
    basicAttackId: basicAttack.id,
    activeSkillId: activeSkill.id,
    activeSkillProgress: {
      level: 1,
      experience: 0,
      branch: null,
    },
    passiveAbilityId: passiveAbility.id,
    passiveAbilityProgress: {
      level: 1,
      experience: 0,
    },
  })

  assert.deepEqual(
    details.map(({ kind }) => kind),
    [
      'basic_attack',
      'active_skill',
      'passive_ability',
    ],
  )
  assert.deepEqual(
    details.map(({ description }) => description),
    [
      formatBasicAttack(basicAttack),
      formatActiveSkill(resolveActiveSkillConfig({
        branch: null,
        level: 1,
        skillId: activeSkill.id,
      })),
      formatPassiveAbility(resolvePassiveAbilityConfig({
        level: 1,
        passiveAbilityId: passiveAbility.id,
      })),
    ],
  )
  assert.deepEqual(
    details.map(({ displayName }) => displayName),
    [
      basicAttack.displayName,
      activeSkill.displayName,
      passiveAbility.displayName,
    ],
  )
  assert.deepEqual(
    details.map(({ iconId }) => iconId),
    [
      basicAttack.iconId,
      activeSkill.iconId,
      passiveAbility.iconId,
    ],
  )
  assert.ok(details.every(({ iconId }) => iconId.length > 0))
  assert.deepEqual(
    details.map(({ level }) => level),
    [null, 1, 1],
  )
  assert.match(details[0]?.description ?? '', /射程 \d+(\.\d+)?/)
  assert.doesNotMatch(
    details[0]?.description ?? '',
    /戰場寬度|射程 [^·。]*%/,
  )
  assert.equal(details[0]?.progressText, null)
  assert.equal(
    details[1]?.progressText,
    `Lv.1/${FUSION_CONFIG.activeSkillProgression.maximumLevel} · 0/${FUSION_CONFIG.activeSkillProgression.experienceRequiredByLevel[0]} EXP`,
  )
  assert.equal(
    details[2]?.progressText,
    `Lv.1/${FUSION_CONFIG.passiveAbilityProgression.maximumLevel} · 0/${FUSION_CONFIG.passiveAbilityProgression.experienceRequiredByLevel[0]} EXP`,
  )
})

test('keeps initial active skill text concise and omits inactive mechanics', () => {
  const galeArrow = ACTIVE_SKILLS.find(
    ({ id }) => id === 'gale_arrow',
  )
  const shieldBash = ACTIVE_SKILLS.find(
    ({ id }) => id === 'shield_bash',
  )
  assert.ok(galeArrow)
  assert.ok(shieldBash)

  const initialGaleArrowDescription = formatActiveSkill(
    resolveActiveSkillConfig({
      branch: null,
      level: 1,
      skillId: galeArrow.id,
    }),
  )
  const upgradedGaleArrowDescription = formatActiveSkill(
    resolveActiveSkillConfig({
      branch: null,
      level: 4,
      skillId: galeArrow.id,
    }),
  )
  const shieldBashDescription = formatActiveSkill(
    resolveActiveSkillConfig({
      branch: null,
      level: 1,
      skillId: shieldBash.id,
    }),
  )

  assert.equal(
    initialGaleArrowDescription,
    '攻擊最近敵人，造成 120% 攻擊傷害。',
  )
  assert.doesNotMatch(
    initialGaleArrowDescription,
    /順風|120%.*120%/,
  )
  assert.match(upgradedGaleArrowDescription, /3 層順風/)
  assert.equal(
    shieldBashDescription,
    '衝向最近敵人，造成 120% 攻擊傷害，並造成擊退。',
  )
  assert.doesNotMatch(shieldBashDescription, /10|單位/)

  const initialDescriptions = new Map(
    ACTIVE_SKILLS.map((skill) => [
      skill.id,
      formatActiveSkill(resolveActiveSkillConfig({
        branch: null,
        level: 1,
        skillId: skill.id,
      })),
    ]),
  )

  assert.equal(
    initialDescriptions.get('poison_knife'),
    '造成 60% 攻擊傷害，並疊 1 層刀毒（每秒造成 8% 傷害，持續 6 秒，最多 5 層）。',
  )
  assert.equal(
    initialDescriptions.get('arc_cannon'),
    '造成 130% 攻擊傷害，並連鎖附近 1 名敵人造成 65% 傷害。',
  )
  assert.equal(
    initialDescriptions.get('expose_thrust'),
    '近距離刺擊最近敵人，造成 145% 攻擊傷害。',
  )
  assert.equal(
    initialDescriptions.get('explosive_fireball'),
    '轟炸敵人最密集處，對半徑 16 內所有敵人造成 140% 傷害。',
  )
})

test('keeps conditional passive text focused on the player decision', () => {
  const rescueInstinct = PASSIVE_ABILITIES.find(
    ({ id }) => id === 'rescue_instinct',
  )
  assert.ok(rescueInstinct)

  assert.equal(
    formatPassiveAbility(resolvePassiveAbilityConfig({
      level: 1,
      passiveAbilityId: rescueInstinct.id,
    })),
    '每場首次有其他隊友低於 35% 生命時，給予 180% 防禦力護盾，持續 4 秒。',
  )
})

test('provides complete passive growth and branch-aware active growth on demand', () => {
  const activeSkill = ACTIVE_SKILLS[0]
  const passiveAbility = PASSIVE_ABILITIES[0]
  assert.ok(activeSkill)
  assert.ok(passiveAbility)

  const activeGrowth = getCharacterAbilityGrowth({
    kind: 'active_skill',
    skillId: activeSkill.id,
  })
  const passiveGrowth = getCharacterAbilityGrowth({
    kind: 'passive_ability',
    skillId: passiveAbility.id,
  })

  assert.deepEqual(
    activeGrowth.commonLevels.map(({ level }) => level),
    [1, 2, 3, 4],
  )
  assert.deepEqual(
    activeGrowth.branches.map(({ branch }) => branch),
    ['A', 'B', 'C'],
  )
  assert.ok(activeGrowth.branches.every(
    ({ levels }) =>
      levels.map(({ level }) => level).join(',') === '5,6,7,8',
  ))
  assert.deepEqual(
    passiveGrowth.levels.map(({ level }) => level),
    [1, 2, 3, 4, 5],
  )
  assert.ok(
    [
      ...activeGrowth.commonLevels,
      ...activeGrowth.branches.flatMap(({ levels }) => levels),
      ...passiveGrowth.levels,
    ].every(({ description }) => description.length > 0),
  )
  assert.ok(
    [
      ...activeGrowth.commonLevels,
      ...activeGrowth.branches.flatMap(({ levels }) => levels),
      ...passiveGrowth.levels,
    ].every(
      ({ changeDescription }) =>
        changeDescription.length > 0
        && !changeDescription.includes('_'),
    ),
  )
  assert.notEqual(
    activeGrowth.commonLevels[1]?.changeDescription,
    activeGrowth.commonLevels[1]?.description,
  )
})

test('keeps every generated ability description free of internal identifiers', () => {
  const descriptions = [
    ...ACTIVE_SKILLS.flatMap((skill) => {
      const growth = getCharacterAbilityGrowth({
        kind: 'active_skill',
        skillId: skill.id,
      })

      return [
        ...growth.commonLevels,
        ...growth.branches.flatMap(({ levels }) => levels),
      ].flatMap(
        ({ changeDescription, description }) => [
          changeDescription,
          description,
        ],
      )
    }),
    ...PASSIVE_ABILITIES.flatMap((ability) => {
      const growth = getCharacterAbilityGrowth({
        kind: 'passive_ability',
        skillId: ability.id,
      })

      return growth.levels.flatMap(
        ({ changeDescription, description }) => [
          changeDescription,
          description,
        ],
      )
    }),
  ]

  assert.ok(descriptions.every(
    (description) =>
      description.length > 0
      && !description.includes('_'),
  ))
})

test('keeps a clicked ability open until the same trigger or an outside action dismisses it', () => {
  const pinnedState = reduceAbilityTooltipState(
    INITIAL_ABILITY_TOOLTIP_STATE,
    {
      type: 'toggle_pin',
    },
  )

  assert.equal(isAbilityTooltipVisible(pinnedState), true)

  const toggledClosedState = reduceAbilityTooltipState(
    pinnedState,
    {
      type: 'toggle_pin',
    },
  )

  assert.equal(
    isAbilityTooltipVisible(toggledClosedState),
    false,
  )

  const focusedState = reduceAbilityTooltipState(
    INITIAL_ABILITY_TOOLTIP_STATE,
    {
      type: 'focus',
    },
  )
  const dismissedState = reduceAbilityTooltipState(
    focusedState,
    {
      type: 'dismiss',
    },
  )

  assert.equal(isAbilityTooltipVisible(focusedState), true)
  assert.equal(isAbilityTooltipVisible(dismissedState), false)
})

test('shows tooltip transiently for hover and focus after leaving a dismissed trigger', () => {
  const hoveredState = reduceAbilityTooltipState(
    INITIAL_ABILITY_TOOLTIP_STATE,
    {
      type: 'pointer_enter',
    },
  )
  const dismissedState = reduceAbilityTooltipState(
    hoveredState,
    {
      type: 'dismiss',
    },
  )
  const leftState = reduceAbilityTooltipState(
    dismissedState,
    {
      type: 'pointer_leave',
    },
  )
  const focusedState = reduceAbilityTooltipState(
    leftState,
    {
      type: 'focus',
    },
  )

  assert.equal(isAbilityTooltipVisible(hoveredState), true)
  assert.equal(isAbilityTooltipVisible(dismissedState), false)
  assert.equal(isAbilityTooltipVisible(leftState), false)
  assert.equal(isAbilityTooltipVisible(focusedState), true)
})

test('shows MAX instead of a next-level requirement at the skill cap', () => {
  const basicAttack = BASIC_ATTACKS[0]
  const activeSkill = ACTIVE_SKILLS[0]
  const passiveAbility = PASSIVE_ABILITIES[0]
  assert.ok(basicAttack)
  assert.ok(activeSkill)
  assert.ok(passiveAbility)

  const details = getCharacterAbilityDetails({
    basicAttackId: basicAttack.id,
    activeSkillId: activeSkill.id,
    activeSkillProgress: {
      level: FUSION_CONFIG.activeSkillProgression.maximumLevel,
      experience: 0,
      branch: 'A',
    },
    passiveAbilityId: passiveAbility.id,
    passiveAbilityProgress: {
      level: FUSION_CONFIG.passiveAbilityProgression.maximumLevel,
      experience: 0,
    },
  })

  assert.equal(
    details[1]?.progressText,
    `Lv.${FUSION_CONFIG.activeSkillProgression.maximumLevel}/${FUSION_CONFIG.activeSkillProgression.maximumLevel} · MAX · 分支 A`,
  )
  assert.equal(
    details[2]?.progressText,
    `Lv.${FUSION_CONFIG.passiveAbilityProgression.maximumLevel}/${FUSION_CONFIG.passiveAbilityProgression.maximumLevel} · MAX`,
  )
  assert.equal(
    details[2]?.description,
    formatPassiveAbility(resolvePassiveAbilityConfig({
      level: FUSION_CONFIG.passiveAbilityProgression.maximumLevel,
      passiveAbilityId: passiveAbility.id,
    })),
  )
  assert.notEqual(
    details[2]?.description,
    formatPassiveAbility(resolvePassiveAbilityConfig({
      level: 1,
      passiveAbilityId: passiveAbility.id,
    })),
  )
  assert.ok(
    (details[2]?.description.match(/。/g) ?? []).length <= 2,
  )
})

test('keeps a legacy level-five branchless skill visible for supplementary selection', () => {
  const basicAttack = BASIC_ATTACKS[0]
  const activeSkill = ACTIVE_SKILLS[0]
  const passiveAbility = PASSIVE_ABILITIES[0]
  assert.ok(basicAttack)
  assert.ok(activeSkill)
  assert.ok(passiveAbility)

  const details = getCharacterAbilityDetails({
    basicAttackId: basicAttack.id,
    activeSkillId: activeSkill.id,
    activeSkillProgress: {
      level: 5,
      experience: 0,
      branch: null,
    },
    passiveAbilityId: passiveAbility.id,
    passiveAbilityProgress: {
      level: 1,
      experience: 0,
    },
  })

  assert.equal(details[1]?.displayName, activeSkill.displayName)
  assert.match(
    details[1]?.progressText ?? '',
    /Lv\.5\/8.*待選分支/,
  )
})

test('throws a contextual error for an unknown ability identifier', () => {
  const activeSkill = ACTIVE_SKILLS[0]
  const passiveAbility = PASSIVE_ABILITIES[0]
  assert.ok(activeSkill)
  assert.ok(passiveAbility)

  assert.throws(
    () => getCharacterAbilityDetails({
      basicAttackId: 'missing-basic-attack' as never,
      activeSkillId: activeSkill.id,
      activeSkillProgress: {
        level: 1,
        experience: 0,
        branch: null,
      },
      passiveAbilityId: passiveAbility.id,
      passiveAbilityProgress: {
        level: 1,
        experience: 0,
      },
    }),
    /basic attack config "missing-basic-attack" was not found/,
  )
})

test('resolves display details for the newly released passive abilities', () => {
  const basicAttack = BASIC_ATTACKS[0]
  const activeSkill = ACTIVE_SKILLS[0]
  assert.ok(basicAttack)
  assert.ok(activeSkill)

  for (
    const passiveAbilityId
    of ['victory_pursuit', 'rescue_instinct'] as const
  ) {
    const passiveAbility = PASSIVE_ABILITIES.find(
      ({ id }) => id === passiveAbilityId,
    )
    assert.ok(passiveAbility)

    const details = getCharacterAbilityDetails({
      basicAttackId: basicAttack.id,
      activeSkillId: activeSkill.id,
      activeSkillProgress: {
        level: 1,
        experience: 0,
        branch: null,
      },
      passiveAbilityId,
      passiveAbilityProgress: {
        level: FUSION_CONFIG.passiveAbilityProgression.maximumLevel,
        experience: 0,
      },
    })
    const passiveDetail = details.find(
      ({ kind }) => kind === 'passive_ability',
    )

    assert.equal(
      passiveDetail?.displayName,
      passiveAbility.displayName,
    )
    assert.equal(
      passiveDetail?.description,
      formatPassiveAbility(resolvePassiveAbilityConfig({
        level: FUSION_CONFIG.passiveAbilityProgression.maximumLevel,
        passiveAbilityId,
      })),
    )
  }
})
