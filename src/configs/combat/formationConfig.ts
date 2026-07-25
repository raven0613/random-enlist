export interface FormationConfig {
  readonly maxFormationTemplateCount: number
  readonly maxPlayerFormationSize: number
  readonly minimumPositionX: number
  readonly maximumPositionX: number
  readonly positionStep: number
  readonly defaultCurrentFormationName: string
}

export const FORMATION_CONFIG = {
  maxFormationTemplateCount: 2,
  maxPlayerFormationSize: 5,
  minimumPositionX: 0.08,
  maximumPositionX: 0.92,
  positionStep: 0.02,
  defaultCurrentFormationName: '第一隊',
} as const satisfies FormationConfig
