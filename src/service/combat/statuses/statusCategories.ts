import type {
  StatusInstance,
} from './statusTypes.ts'

export type NegativeStatusCategory =
  | 'damage_over_time'
  | 'attribute_debuff'
  | 'action_control'
  | 'movement_restriction'
  | 'consumable_marker'

function getCategory(
  status: StatusInstance,
): NegativeStatusCategory | null {
  switch (status.payload.type) {
    case 'periodic_damage':
      return 'damage_over_time'
    case 'control':
      return 'action_control'
    case 'marker':
    case 'cooperative_mark':
      return 'consumable_marker'
    case 'attribute_modifier':
      if (!status.tags.includes('debuff')) {
        return null
      }

      return status.payload.attribute === 'movement_speed'
        ? 'movement_restriction'
        : 'attribute_debuff'
    case 'periodic_heal':
    case 'shield':
      return null
  }
}

export function getNegativeStatusCategories(
  statuses: readonly StatusInstance[],
): ReadonlySet<NegativeStatusCategory> {
  return new Set(
    statuses.flatMap((status) => {
      const category = getCategory(status)

      return category ? [category] : []
    }),
  )
}

export function isExtendableNegativeStatus(
  status: StatusInstance,
): boolean {
  if (status.naturalExpiration === 'never') {
    return false
  }

  return status.payload.type === 'periodic_damage'
    || (
      status.payload.type === 'attribute_modifier'
      && status.tags.includes('debuff')
    )
}
