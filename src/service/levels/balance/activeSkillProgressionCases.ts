import type {
  ActiveSkillBranch,
} from '../../../configs/combat/activeSkills.ts'

export type ActiveSkillProgressionSpan = 'adjacent' | 'cumulative'

export interface ActiveSkillProgressionCase {
  readonly branch: ActiveSkillBranch | null
  readonly earlierBranch: ActiveSkillBranch | null
  readonly earlierLevel: number
  readonly id: string
  readonly laterBranch: ActiveSkillBranch | null
  readonly laterLevel: number
  readonly span: ActiveSkillProgressionSpan
}

const BRANCHES = ['A', 'B', 'C'] as const
const SHARED_ADJACENT_LEVELS = [
  [1, 2],
  [2, 3],
  [3, 4],
] as const
const BRANCH_ADJACENT_LEVELS = [
  [4, 5],
  [5, 6],
  [6, 7],
  [7, 8],
] as const
const BRANCH_CUMULATIVE_LEVELS = [
  [1, 5],
  [5, 8],
  [1, 8],
] as const

function createCase(
  branch: ActiveSkillBranch | null,
  earlierLevel: number,
  laterLevel: number,
  span: ActiveSkillProgressionSpan,
): ActiveSkillProgressionCase {
  return {
    branch,
    earlierBranch: earlierLevel >= 5 ? branch : null,
    earlierLevel,
    id: `${branch ?? 'shared'}:${earlierLevel}>${laterLevel}`,
    laterBranch: laterLevel >= 5 ? branch : null,
    laterLevel,
    span,
  }
}

export function createActiveSkillProgressionCases(): readonly ActiveSkillProgressionCase[] {
  return [
    ...SHARED_ADJACENT_LEVELS.map(([earlierLevel, laterLevel]) =>
      createCase(null, earlierLevel, laterLevel, 'adjacent')
    ),
    ...BRANCHES.flatMap((branch) =>
      BRANCH_ADJACENT_LEVELS.map(([earlierLevel, laterLevel]) =>
        createCase(branch, earlierLevel, laterLevel, 'adjacent')
      )
    ),
    ...BRANCHES.flatMap((branch) =>
      BRANCH_CUMULATIVE_LEVELS.map(([earlierLevel, laterLevel]) =>
        createCase(branch, earlierLevel, laterLevel, 'cumulative')
      )
    ),
  ]
}
