import {
  useState,
} from 'react'
import type {
  CandidateCharacter,
  RosterCharacter,
} from '../../service/character/characterTypes.ts'
import type {
  ConfirmReplacementResult,
} from '../../service/recruitment/recruitmentTypes.ts'
import {
  CharacterSummary,
} from '../character/CharacterSummary.tsx'
import {
  RosterMemberCard,
} from '../roster/RosterMemberCard.tsx'
import './ReplacementPanel.scss'

interface ReplacementPanelProps {
  readonly candidate: CandidateCharacter
  readonly roster: readonly RosterCharacter[]
  readonly assignedCharacterIds: ReadonlySet<string>
  readonly onConfirm: (
    replacedCharacterId: string,
  ) => ConfirmReplacementResult
  readonly onReturn: () => void
}

export function ReplacementPanel({
  assignedCharacterIds,
  candidate,
  roster,
  onConfirm,
  onReturn,
}: ReplacementPanelProps) {
  const [selectedCharacterId, setSelectedCharacterId] = useState<
    string | null
  >(null)
  const [errorMessage, setErrorMessage] = useState('')

  const handleConfirmation = () => {
    if (selectedCharacterId === null) {
      return
    }

    const result = onConfirm(selectedCharacterId)

    if (!result.ok) {
      setErrorMessage('替換失敗，請重新選擇目前席位中的角色。')
    }
  }

  return (
    <div className="replacement-panel">
      <div className="replacement-panel__notice">
        <div>
          <p className="section-kicker">Replacement Review / 02</p>
          <h3>確認替換席位</h3>
        </div>
        <p id="replacement-warning">
          被替換角色會直接離團，沒有退款、角色價值或合成收益。
          只有按下確認後才會更動席位。
        </p>
        <button type="button" onClick={onReturn}>
          返回候選人
        </button>
      </div>

      <section
        className="replacement-panel__candidate"
        aria-labelledby="replacement-candidate-heading"
      >
        <h4 id="replacement-candidate-heading">準備加入的新角色</h4>
        <CharacterSummary character={candidate} />
      </section>

      <fieldset className="replacement-panel__targets">
        <legend>選擇要移除的現有角色</legend>
        <ul>
          {roster.map((character) => (
            <li
              className={
                selectedCharacterId === character.id
                  ? 'replacement-panel__target replacement-panel__target--selected'
                  : 'replacement-panel__target'
              }
              key={character.id}
            >
              <RosterMemberCard
                character={character}
                isInCurrentFormation={
                  assignedCharacterIds.has(character.id)
                }
              />
              <label className="replacement-panel__target-control">
                <input
                  type="radio"
                  name="replacement-target"
                  value={character.id}
                  checked={selectedCharacterId === character.id}
                  onChange={() => {
                    setSelectedCharacterId(character.id)
                    setErrorMessage('')
                  }}
                />
                <span>移除 {character.name}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <div className="replacement-panel__confirmation">
        <p aria-live="polite">
          {errorMessage || '確認後將立即完成替換，這個動作無法復原。'}
        </p>
        <button
          type="button"
          disabled={selectedCharacterId === null}
          aria-describedby="replacement-warning"
          onClick={handleConfirmation}
        >
          確認替換且不取得收益
        </button>
      </div>
    </div>
  )
}
