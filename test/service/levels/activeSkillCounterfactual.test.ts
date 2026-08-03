import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ACTIVE_SKILLS,
} from '../../../src/configs/combat/activeSkills.ts'
import type {
  ActiveSkillBranch,
  ActiveSkillEffectDefinition,
} from '../../../src/configs/combat/activeSkills.ts'
import {
  createActiveSkillCounterfactual,
} from '../../../src/service/levels/balance/createActiveSkillCounterfactual.ts'
import {
  resolveActiveSkillConfig,
} from '../../../src/service/combat/skills/resolveActiveSkillConfig.ts'

const LEVEL = 8

function getDefinition(skillId: string) {
  const definition = ACTIVE_SKILLS.find(({ id }) => id === skillId)
  assert.ok(definition)
  return definition
}

function resolve(
  skillId: string,
  branch: ActiveSkillBranch,
) {
  return resolveActiveSkillConfig({
    branch,
    level: LEVEL,
    skillId,
  })
}

function getEffect(
  effects: readonly ActiveSkillEffectDefinition[],
  effectId: string,
) {
  const effect = effects.find((candidate) =>
    candidate.effectId === effectId
  )
  assert.ok(effect)
  return effect
}

test('magnitude and cadence counterfactuals change resolved values without mutating production definitions', () => {
  const definition = getDefinition('explosive_fireball')
  const resolved = resolve('explosive_fireball', 'A')
  const sourceDamage = getEffect(
    resolved.effects,
    'fireball_explosion',
  )
  assert.equal(sourceDamage.type, 'damage')
  if (sourceDamage.type !== 'damage') return

  const magnitudeRatio = 1.5
  const magnitude = createActiveSkillCounterfactual({
    branch: 'A',
    definition,
    level: LEVEL,
    profile: { type: 'magnitude', ratio: magnitudeRatio },
  })
  const magnitudeResolved = resolveActiveSkillConfig({
    branch: 'A',
    definitions: [magnitude],
    level: LEVEL,
    skillId: definition.id,
  })
  const magnitudeDamage = getEffect(
    magnitudeResolved.effects,
    sourceDamage.effectId,
  )
  assert.equal(magnitudeDamage.type, 'damage')
  if (magnitudeDamage.type !== 'damage') return

  assert.equal(
    magnitudeDamage.damageMultiplier,
    sourceDamage.damageMultiplier * magnitudeRatio,
  )
  assert.equal(
    getEffect(resolve(definition.id, 'A').effects, sourceDamage.effectId),
    sourceDamage,
  )

  const cadenceRatio = 0.7
  const cadence = createActiveSkillCounterfactual({
    branch: 'A',
    definition,
    level: LEVEL,
    profile: { type: 'cadence', ratio: cadenceRatio },
  })
  const cadenceResolved = resolveActiveSkillConfig({
    branch: 'A',
    definitions: [cadence],
    level: LEVEL,
    skillId: definition.id,
  })

  assert.equal(
    cadenceResolved.cooldownSeconds,
    resolved.cooldownSeconds * cadenceRatio,
  )
  assert.equal(
    cadenceResolved.castSeconds,
    resolved.castSeconds * cadenceRatio,
  )
})

test('coverage, condition, and control counterfactuals isolate their intended config levers', () => {
  const fireball = getDefinition('explosive_fireball')
  const resolvedFireball = resolve('explosive_fireball', 'C')
  const explosion = getEffect(
    resolvedFireball.effects,
    'fireball_explosion',
  )
  const knockback = getEffect(
    resolvedFireball.effects,
    'fireball_knockback',
  )
  const stun = getEffect(
    resolvedFireball.effects,
    'fireball_stun',
  )
  assert.equal(explosion.target.type, 'nearby_enemies')
  assert.equal(knockback.type, 'forced_displacement')
  assert.equal(stun.type, 'apply_status')
  if (
    explosion.target.type !== 'nearby_enemies'
    || knockback.type !== 'forced_displacement'
    || stun.type !== 'apply_status'
  ) return

  const coverageRatio = 1.4
  const coverage = createActiveSkillCounterfactual({
    branch: 'C',
    definition: fireball,
    level: LEVEL,
    profile: {
      type: 'coverage',
      countIncrease: 1,
      ratio: coverageRatio,
    },
  })
  const coverageExplosion = getEffect(
    resolveActiveSkillConfig({
      branch: 'C', definitions: [coverage], level: LEVEL,
      skillId: fireball.id,
    }).effects,
    explosion.effectId,
  )
  assert.equal(coverageExplosion.target.type, 'nearby_enemies')
  if (coverageExplosion.target.type !== 'nearby_enemies') return
  assert.equal(
    coverageExplosion.target.radius,
    explosion.target.radius * coverageRatio,
  )

  const controlRatio = 1.5
  const control = createActiveSkillCounterfactual({
    branch: 'C',
    definition: fireball,
    level: LEVEL,
    profile: { type: 'control', ratio: controlRatio },
  })
  const controlEffects = resolveActiveSkillConfig({
    branch: 'C', definitions: [control], level: LEVEL,
    skillId: fireball.id,
  }).effects
  const controlKnockback = getEffect(
    controlEffects,
    knockback.effectId,
  )
  const controlStun = getEffect(controlEffects, stun.effectId)
  assert.equal(controlKnockback.type, 'forced_displacement')
  assert.equal(controlStun.type, 'apply_status')
  if (
    controlKnockback.type !== 'forced_displacement'
    || controlStun.type !== 'apply_status'
  ) return
  assert.equal(
    controlKnockback.distance,
    knockback.distance * controlRatio,
  )
  assert.equal(
    controlStun.status.durationSeconds,
    stun.status.durationSeconds * controlRatio,
  )

  const poison = getDefinition('poison_knife')
  const corrosion = getEffect(
    resolve('poison_knife', 'A').effects,
    'corrosion_defense',
  )
  assert.ok(corrosion.condition)
  const unconditional = createActiveSkillCounterfactual({
    branch: 'A',
    definition: poison,
    level: LEVEL,
    profile: { type: 'unconditional' },
  })
  const unconditionalCorrosion = getEffect(
    resolveActiveSkillConfig({
      branch: 'A', definitions: [unconditional], level: LEVEL,
      skillId: poison.id,
    }).effects,
    corrosion.effectId,
  )

  assert.equal(unconditionalCorrosion.condition, undefined)
  assert.ok(getEffect(resolve('poison_knife', 'A').effects, corrosion.effectId).condition)
})

test('requirement counterfactual lowers category gates without changing effect strength', () => {
  const definition = getDefinition('abnormal_resonance')
  const extension = getEffect(
    resolve('abnormal_resonance', 'B').effects,
    'resonance_extension',
  )
  assert.equal(extension.type, 'extend_status_durations')
  if (extension.type !== 'extend_status_durations') return

  const candidate = createActiveSkillCounterfactual({
    branch: 'B',
    definition,
    level: LEVEL,
    profile: { type: 'requirements', countReduction: 1 },
  })
  const candidateExtension = getEffect(
    resolveActiveSkillConfig({
      branch: 'B', definitions: [candidate], level: LEVEL,
      skillId: definition.id,
    }).effects,
    extension.effectId,
  )
  assert.equal(candidateExtension.type, 'extend_status_durations')
  if (candidateExtension.type !== 'extend_status_durations') return

  assert.equal(
    candidateExtension.minimumStatusCategories,
    extension.minimumStatusCategories - 1,
  )
  assert.equal(candidateExtension.seconds, extension.seconds)
})
