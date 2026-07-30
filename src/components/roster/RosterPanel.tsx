import {
  useId,
  useMemo,
  useState,
} from 'react'
import {
  getFormationCharacterIds,
} from '../../service/combat/formation/formationOperations.ts'
import {
  useRoundStore,
} from '../../store/useRoundStore.ts'
import {
  RosterMemberCard,
} from './RosterMemberCard.tsx'
import {
  orderRosterMembersByFormation,
} from './orderRosterMembers.ts'
import './RosterPanel.scss'

export function RosterPanel() {
  const memberListId = useId()
  const [isExpanded, setIsExpanded] = useState(false)
  const roster = useRoundStore((state) => state.roster)
  const rosterCapacity = useRoundStore((state) => state.rosterCapacity)
  const currentFormation = useRoundStore(
    (state) => state.currentFormation,
  )
  const openFormationOverlay = useRoundStore(
    (state) => state.openFormationOverlay,
  )
  const openFusion = useRoundStore((state) => state.openFusion)
  const openActiveSkillBranchChoice = useRoundStore(
    (state) => state.openActiveSkillBranchChoice,
  )
  const battleStatus = useRoundStore(
    (state) => state.battleStatus,
  )
  const assignedCharacterIds = useMemo(
    () => new Set(
      getFormationCharacterIds(currentFormation),
    ),
    [currentFormation],
  )
  const orderedRoster = useMemo(
    () => orderRosterMembersByFormation(
      roster,
      assignedCharacterIds,
    ),
    [assignedCharacterIds, roster],
  )

  return (
    <section
      className={
        isExpanded
          ? 'roster-panel roster-panel--expanded'
          : 'roster-panel'
      }
      aria-labelledby="roster-heading"
    >
      <div className="roster-panel__heading">
        <div>
          <p className="section-kicker">Active Contracts</p>
          <h2 id="roster-heading">成員欄</h2>
          <p className="roster-panel__context">
            {isExpanded
              ? '全部正式成員'
              : '正式成員預覽'}
          </p>
        </div>
        <div className="roster-panel__actions">
          <strong>{roster.length} / {rosterCapacity}</strong>
          <button
            className="roster-panel__formation-action"
            type="button"
            disabled={battleStatus !== 'preparing'}
            onClick={openFormationOverlay}
          >
            {battleStatus === 'preparing' ? '編隊' : '戰鬥中'}
          </button>
          <button
            className="roster-panel__fusion-action"
            type="button"
            disabled={roster.length < 2}
            onClick={openFusion}
          >
            合成
          </button>
          <button
            type="button"
            disabled={roster.length === 0}
            aria-controls={memberListId}
            aria-expanded={isExpanded}
            onClick={() => setIsExpanded((wasExpanded) => !wasExpanded)}
          >
            {isExpanded ? '收合成員' : '顯示全部'}
          </button>
        </div>
      </div>

      {roster.length === 0 ? (
        <div className="roster-panel__empty">
          <span aria-hidden="true">＋</span>
          <div>
            <h3>尚未錄用任何角色</h3>
            <p>從上方開啟履歷審核，錄用角色會保存在這裡。</p>
          </div>
        </div>
      ) : (
        <div className="roster-panel__viewport">
          <ul className="roster-panel__list" id={memberListId}>
            {orderedRoster.map((character) => (
              <li key={character.id}>
                <RosterMemberCard
                  character={character}
                  presentation={isExpanded ? 'detailed' : 'compact'}
                  isInCurrentFormation={
                    assignedCharacterIds.has(character.id)
                  }
                  onSelectActiveSkillBranch={
                    openActiveSkillBranchChoice
                  }
                />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
