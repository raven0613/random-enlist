import type {
  ProfessionId,
} from '../../configs/character/professions.ts'
import type {
  RosterCharacter,
} from '../character/characterTypes.ts'

interface DuesProfessionConfig {
  readonly id: ProfessionId
  readonly baseDuesPerSecond: number
}

function findProfessionDues(
  professionId: ProfessionId,
  professions: readonly DuesProfessionConfig[],
): number {
  const profession = professions.find(({ id }) => id === professionId)

  if (!profession) {
    throw new Error(
      `Cannot calculate dues: profession config "${professionId}" was not found`,
    )
  }

  return profession.baseDuesPerSecond
}

export function calculateTotalDuesPerSecond(
  roster: readonly RosterCharacter[],
  professions: readonly DuesProfessionConfig[],
): number {
  return roster.reduce(
    (total, character) =>
      total + findProfessionDues(character.professionId, professions),
    0,
  )
}

export function calculateDuesIncome(
  roster: readonly RosterCharacter[],
  elapsedSeconds: number,
  professions: readonly DuesProfessionConfig[],
): number {
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) {
    throw new Error(
      'Cannot calculate dues income: elapsed seconds must be a non-negative finite number',
    )
  }

  return calculateTotalDuesPerSecond(roster, professions) * elapsedSeconds
}
