import type {
  ProjectileInterception,
} from './combatTypes.ts'

type ProjectileInterceptionSetup =
  | {
      readonly interception:
        | 'first_valid_unit'
        | 'ignore_intervening_units'
    }
  | {
      readonly interception: 'pierce_valid_units'
      readonly maximumHits: number | null
    }

export function createProjectileInterception(
  setup: ProjectileInterceptionSetup,
):
  | {
      readonly interception: Exclude<
        ProjectileInterception,
        'pierce_valid_units'
      >
    }
  | {
      readonly interception: 'pierce_valid_units'
      readonly maximumHits: number | null
      readonly hitTargetIds: readonly string[]
    } {
  return setup.interception === 'pierce_valid_units'
    ? {
        interception: setup.interception,
        maximumHits: setup.maximumHits,
        hitTargetIds: [],
      }
    : { interception: setup.interception }
}
