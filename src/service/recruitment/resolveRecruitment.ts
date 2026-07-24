import type {
  RosterCharacter,
} from '../character/characterTypes.ts'
import type {
  RecruitmentBatch,
  ReplacementResolution,
  RecruitmentResolution,
} from './recruitmentTypes.ts'

export interface ResolveRecruitmentOptions {
  readonly batch: RecruitmentBatch
  readonly candidateId: string
  readonly recruitedAtRoundSeconds: number
  readonly roster: readonly RosterCharacter[]
  readonly rosterCapacity: number
}

export function resolveRecruitment({
  batch,
  candidateId,
  recruitedAtRoundSeconds,
  roster,
  rosterCapacity,
}: ResolveRecruitmentOptions): RecruitmentResolution {
  const selectedCandidate = batch.candidates.find(
    ({ id }) => id === candidateId,
  )

  if (!selectedCandidate) {
    return {
      ok: false,
      reason: 'candidate_not_found',
    }
  }

  if (roster.length >= rosterCapacity) {
    return {
      ok: false,
      reason: 'roster_full',
    }
  }

  const recruitedCharacter: RosterCharacter = {
    ...selectedCandidate,
    status: 'idle',
    recruitedAtRoundSeconds,
    idleSinceRoundSeconds: recruitedAtRoundSeconds,
  }

  return {
    ok: true,
    roster: [
      ...roster,
      recruitedCharacter,
    ],
  }
}

export interface ResolveReplacementOptions {
  readonly batch: RecruitmentBatch
  readonly candidateId: string
  readonly replacedCharacterId: string
  readonly recruitedAtRoundSeconds: number
  readonly roster: readonly RosterCharacter[]
}

export function resolveReplacement({
  batch,
  candidateId,
  replacedCharacterId,
  recruitedAtRoundSeconds,
  roster,
}: ResolveReplacementOptions): ReplacementResolution {
  const selectedCandidate = batch.candidates.find(
    ({ id }) => id === candidateId,
  )

  if (!selectedCandidate) {
    return {
      ok: false,
      reason: 'candidate_not_found',
    }
  }

  const replacedCharacterIndex = roster.findIndex(
    ({ id }) => id === replacedCharacterId,
  )

  if (replacedCharacterIndex < 0) {
    return {
      ok: false,
      reason: 'roster_character_not_found',
    }
  }

  const recruitedCharacter: RosterCharacter = {
    ...selectedCandidate,
    status: 'idle',
    recruitedAtRoundSeconds,
    idleSinceRoundSeconds: recruitedAtRoundSeconds,
  }

  return {
    ok: true,
    roster: roster.map((character, index) =>
      index === replacedCharacterIndex
        ? recruitedCharacter
        : character
    ),
  }
}
