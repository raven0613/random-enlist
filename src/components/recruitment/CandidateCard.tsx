import type {
  CandidateCharacter,
} from '../../service/character/characterTypes.ts'
import {
  CharacterSummary,
} from '../character/CharacterSummary.tsx'
import './CandidateCard.scss'

interface CandidateCardProps {
  readonly candidate: CandidateCharacter
  readonly onFuse: (candidateId: string) => void
  readonly onSelect: (candidateId: string) => void
}

export function CandidateCard({
  candidate,
  onFuse,
  onSelect,
}: CandidateCardProps) {
  return (
    <li className="candidate-card">
      <CharacterSummary character={candidate} />
      <div className="candidate-card__actions">
        <button
          className="candidate-card__fuse"
          type="button"
          onClick={() => onFuse(candidate.id)}
        >
          作為材料合成
        </button>
        <button
          className="candidate-card__select"
          type="button"
          onClick={() => onSelect(candidate.id)}
        >
          錄用 {candidate.name}
        </button>
      </div>
    </li>
  )
}
