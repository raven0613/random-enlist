import abilityIconSpriteUrl from '../../assets/abilities/abilityIcons.svg'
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
            <article key={branch}>
              <span>分支 {branch}</span>
              <h4>{presentation.displayName}</h4>
              <dl>
                <div>
                  <dt>Lv5</dt>
                  <dd>{presentation.level5Description}</dd>
                </div>
                <div>
                  <dt>Lv6</dt>
                  <dd>{presentation.level6Description}</dd>
                </div>
                <div>
                  <dt>Lv7</dt>
                  <dd>{presentation.level7Description}</dd>
                </div>
                <div>
                  <dt>Lv8</dt>
                  <dd>{presentation.level8Description}</dd>
                </div>
              </dl>
              <p>
                <strong>最終特色</strong>
                {presentation.finalDescription}
              </p>
              <button
                type="button"
                onClick={() => onChoose(branch)}
              >
                選擇 {branch}・{presentation.displayName}
              </button>
            </article>
          )
        })}
      </div>

      <p
        className="active-skill-branch-choice__message"
        aria-live="assertive"
      >
        {interactionMessage}
      </p>
    </div>
  )
}
