import {
  PROFESSIONS,
} from '../../configs/character/professions.ts'
import type {
  RosterCharacter,
} from '../../service/character/characterTypes.ts'
import {
  requiresActiveSkillBranch,
} from '../../service/character/activeSkillBranch.ts'
import {
  CHARACTER_STATUS_LABELS,
} from '../character/characterStatusLabels.ts'
import {
  getCharacterAbilityDetails,
} from '../character/getCharacterAbilityDetails.ts'
import {
  CharacterPortrait,
} from '../character/CharacterPortrait.tsx'
import {
  CharacterRarityBadge,
} from '../character/CharacterRarityBadge.tsx'
import './RosterMemberCard.scss'

interface RosterMemberCardProps {
  readonly character: RosterCharacter
  readonly onSelectActiveSkillBranch?: (
    characterId: string,
  ) => void
}

export function RosterMemberCard({
  character,
  onSelectActiveSkillBranch,
}: RosterMemberCardProps) {
  const profession = PROFESSIONS.find(
    ({ id }) => id === character.professionId,
  )
  const abilityDetails = getCharacterAbilityDetails(character)
  const activeSkill = abilityDetails.find(
    ({ kind }) => kind === 'active_skill',
  )
  const passiveAbility = abilityDetails.find(
    ({ kind }) => kind === 'passive_ability',
  )

  if (!profession) {
    throw new Error(
      `Cannot render roster member: profession config "${character.professionId}" was not found`,
    )
  }

  if (!activeSkill) {
    throw new Error(
      `Cannot render roster member: active skill detail for "${character.activeSkillId}" was not found`,
    )
  }

  if (!passiveAbility) {
    throw new Error(
      `Cannot render roster member: passive ability detail for "${character.passiveAbilityId}" was not found`,
    )
  }

  return (
    <article
      className="roster-member-card"
      aria-label={`${profession.displayName} ${character.name}`}
    >
      <CharacterPortrait
        character={character}
        className="roster-member-card__portrait"
      />

      <div className="roster-member-card__identity">
        <div className="roster-member-card__classification">
          <span>{profession.displayName}</span>
          <CharacterRarityBadge rarityId={character.rarity} />
        </div>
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
          <dd>
            <span>{activeSkill.displayName}</span>
            <small>{activeSkill.progressText}</small>
          </dd>
        </div>
        <div>
          <dt>被動能力</dt>
          <dd>
            <span>{passiveAbility.displayName}</span>
            <small>{passiveAbility.progressText}</small>
          </dd>
        </div>
      </dl>
      {requiresActiveSkillBranch(character.activeSkillProgress)
        && onSelectActiveSkillBranch ? (
          <button
            className="roster-member-card__branch-action"
            type="button"
            onClick={() =>
              onSelectActiveSkillBranch(character.id)}
          >
            選擇主動技能分支
          </button>
        ) : null}
    </article>
  )
}
