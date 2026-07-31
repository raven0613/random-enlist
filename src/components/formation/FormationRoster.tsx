import type {
  RosterCharacter,
} from '../../service/character/characterTypes.ts'
import {
  RosterMemberCard,
} from '../roster/RosterMemberCard.tsx'
import {
  setDraggedFormationCharacter,
} from './formationDragData.ts'
import './FormationRoster.scss'

interface FormationRosterProps {
  readonly assignedCharacterIds: ReadonlySet<string>
  readonly roster: readonly RosterCharacter[]
  readonly onToggleMember: (characterId: string) => void
}

export function FormationRoster({
  assignedCharacterIds,
  roster,
  onToggleMember,
}: FormationRosterProps) {
  return (
    <aside
      className="formation-roster"
      aria-labelledby="formation-roster-heading"
    >
      <div className="formation-roster__heading">
        <div>
          <p className="section-kicker">Available Roster</p>
          <h3 id="formation-roster-heading">全部成員</h3>
        </div>
        <strong>{roster.length} 名</strong>
      </div>

      {roster.length === 0 ? (
        <div className="formation-roster__empty">
          <strong>尚無正式成員</strong>
          <p>先從履歷審核錄用角色，再回來安排編隊。</p>
        </div>
      ) : (
        <ul>
          {roster.map((character) => {
            const isAssigned = assignedCharacterIds.has(
              character.id,
            )

            return (
              <li
                draggable={!isAssigned}
                key={character.id}
                onDragStart={(event) =>
                  setDraggedFormationCharacter(
                    event.dataTransfer,
                    character.id,
                  )}
              >
                <RosterMemberCard
                  character={character}
                  isInCurrentFormation={isAssigned}
                  presentation="detailed"
                />
                <button
                  type="button"
                  className={isAssigned ? "assigned" : ""}
                  onClick={() => onToggleMember(character.id)}
                >
                  {isAssigned
                    ? '移出現正編隊'
                    : '加入現正編隊'}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </aside>
  )
}
