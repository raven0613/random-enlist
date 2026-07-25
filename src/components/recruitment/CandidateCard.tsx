import type {
  CandidateCharacter,
} from '../../service/character/characterTypes.ts'
import {
  CharacterSummary,
} from '../character/CharacterSummary.tsx'
import './CandidateCard.scss'

interface CandidateCardProps {
  readonly candidate: CandidateCharacter
  readonly onSelect: (candidateId: string) => void
}

export function CandidateCard({
  candidate,
  onSelect,
}: CandidateCardProps) {
  return (
    <li className="candidate-card">
      <CharacterSummary character={candidate} />
      <button
        className="candidate-card__select"
        type="button"
        onClick={() => onSelect(candidate.id)}
      >
        錄用 {candidate.name}
      </button>
    </li>
  )
}
