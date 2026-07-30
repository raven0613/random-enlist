import abilityIconSpriteUrl from '../../assets/abilities/abilityIcons.svg'
import {
  useState,
} from 'react'
import {
  ACTIVE_SKILL_DEFINITIONS,
} from '../../configs/combat/activeSkills.ts'
import type {
  ActiveSkillBranch,
} from '../../configs/combat/activeSkills.ts'
import type {
  RosterCharacter,
} from '../../service/character/characterTypes.ts'
import './ActiveSkillBranchChoice.scss'

interface ActiveSkillBranchChoiceProps {
  readonly character: RosterCharacter
  readonly interactionMessage: string
  readonly onChoose: (branch: ActiveSkillBranch) => void
}

const ACTIVE_SKILL_BRANCHES = ['A', 'B', 'C'] as const

export function ActiveSkillBranchChoice({
  character,
  interactionMessage,
  onChoose,
}: ActiveSkillBranchChoiceProps) {
  const [expandedBranch, setExpandedBranch] =
    useState<ActiveSkillBranch | null>(null)
  const [selectedBranch, setSelectedBranch] =
    useState<ActiveSkillBranch | null>(null)
  const activeSkill = ACTIVE_SKILL_DEFINITIONS.find(
    ({ id }) => id === character.activeSkillId,
  )

  if (!activeSkill) {
    throw new Error(
      `Cannot render active skill branch choice: active skill "${character.activeSkillId}" was not found`,
    )
  }

  return (
    <div className="active-skill-branch-choice">
      <div className="active-skill-branch-choice__skill">
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <use
            href={
              `${abilityIconSpriteUrl}#ability-${activeSkill.iconId}`
            }
          />
        </svg>
        <div>
          <p className="section-kicker">Level 5 Specialization</p>
          <h3>
            {character.name}・{activeSkill.displayName}
            {' '}Lv.{character.activeSkillProgress.level}
          </h3>
          <p>
            選定後不可透過一般合成換線。三條路線皆從目前等級開始生效。
          </p>
        </div>
      </div>

      <div className="active-skill-branch-choice__options">
        {ACTIVE_SKILL_BRANCHES.map((branch) => {
          const branchDefinition = activeSkill.branches[branch]
          const { presentation } = branchDefinition

          return (
            <article
              key={branch}
              className={
                selectedBranch === branch
                  ? 'active-skill-branch-choice__option--selected'
                  : undefined
              }
              tabIndex={0}
              onFocus={(event) => {
                if (event.target === event.currentTarget) {
                  setExpandedBranch(branch)
                }
              }}
            >
              <span>分支 {branch}</span>
              <h4>{presentation.displayName}</h4>
              <p>
                <strong>Lv5 立即效果</strong>
                {presentation.level5Description}
              </p>
              <p>
                <strong>最終玩法</strong>
                {presentation.finalDescription}
              </p>
              <button
                className="active-skill-branch-choice__details"
                type="button"
                aria-expanded={expandedBranch === branch}
                onClick={() => setExpandedBranch(
                  expandedBranch === branch ? null : branch,
                )}
              >
                {expandedBranch === branch
                  ? '收起 Lv5–8'
                  : '查看 Lv5–8'}
              </button>
              {expandedBranch === branch ? (
                <dl>
                  {[
                    presentation.level5Description,
                    presentation.level6Description,
                    presentation.level7Description,
                    presentation.level8Description,
                  ].map((description, index) => (
                    <div key={index + 5}>
                      <dt>Lv{index + 5}</dt>
                      <dd>{description}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
              <button
                type="button"
                aria-pressed={selectedBranch === branch}
                onClick={() => setSelectedBranch(branch)}
              >
                {selectedBranch === branch
                  ? `已選 ${branch}・${presentation.displayName}`
                  : `選擇 ${branch}・${presentation.displayName}`}
              </button>
            </article>
          )
        })}
      </div>

      <button
        className="active-skill-branch-choice__confirm"
        type="button"
        disabled={selectedBranch === null}
        onClick={() => {
          if (selectedBranch) {
            onChoose(selectedBranch)
          }
        }}
      >
        {selectedBranch
          ? `確認選擇分支 ${selectedBranch}`
          : '請先選擇一條分支'}
      </button>

      <p
        className="active-skill-branch-choice__message"
        aria-live="assertive"
      >
        {interactionMessage}
      </p>
    </div>
  )
}
