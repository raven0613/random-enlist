import {
  PROFESSIONS,
} from '../../configs/character/professions.ts'
import {
  ACTIVE_SKILLS,
} from '../../configs/combat/activeSkills.ts'
import type {
  RosterCharacter,
} from '../../service/character/characterTypes.ts'
import {
  CHARACTER_STATUS_LABELS,
} from '../character/characterStatusLabels.ts'
import './RosterMemberCard.scss'

interface RosterMemberCardProps {
  readonly character: RosterCharacter
}

export function RosterMemberCard({
  character,
}: RosterMemberCardProps) {
  const profession = PROFESSIONS.find(
    ({ id }) => id === character.professionId,
  )
  const activeSkill = ACTIVE_SKILLS.find(
    ({ id }) => id === character.activeSkillId,
  )

  if (!profession) {
    throw new Error(
      `Cannot render roster member: profession config "${character.professionId}" was not found`,
    )
  }

  if (!activeSkill) {
    throw new Error(
      `Cannot render roster member: active skill config "${character.activeSkillId}" was not found`,
    )
  }

  return (
    <article
      className="roster-member-card"
      aria-label={`${profession.displayName} ${character.name}`}
    >
      <div className="roster-member-card__portrait" aria-hidden="true">
        {character.name}
      </div>

      <div className="roster-member-card__identity">
        <span>{profession.displayName}</span>
        <h3>{character.name}</h3>
        <p>{CHARACTER_STATUS_LABELS[character.status]}</p>
      </div>

      <dl>
        <div>
          <dt>會費</dt>
          <dd>+${profession.baseDuesPerSecond}/秒</dd>
        </div>
        <div>
          <dt>主動技能</dt>
          <dd>{activeSkill.displayName}</dd>
        </div>
      </dl>
    </article>
  )
}
