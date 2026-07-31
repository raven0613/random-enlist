export const TARGET_PRIORITIES = {
  nearestEnemy: 'nearest_enemy',
  lowestHealthAlly: 'lowest_health_ally',
  self: 'self',
  enemyNearestLowestHealthAlly:
    'enemy_nearest_lowest_health_ally',
  mostEnemiesInPath: 'most_enemies_in_path',
  mostEnemiesInArea: 'most_enemies_in_area',
  highestPredictedStatusArea:
    'highest_predicted_status_area',
} as const

export type TargetPriority =
  (typeof TARGET_PRIORITIES)[keyof typeof TARGET_PRIORITIES]

export const TARGET_LOCK_STRATEGIES = {
  perAction: 'per_action',
  untilDefeated: 'until_defeated',
} as const

export type TargetLockStrategy =
  (typeof TARGET_LOCK_STRATEGIES)[
    keyof typeof TARGET_LOCK_STRATEGIES
  ]
