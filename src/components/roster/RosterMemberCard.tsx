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
  CharacterAbilityTooltip,
} from '../character/CharacterAbilityTooltip.tsx'
import {
  CharacterPortraitFrame,
} from '../character/CharacterPortraitFrame.tsx'
import {
  CharacterStatList,
} from '../character/CharacterStatList.tsx'
import {
  getCharacterAbilityDetails,
} from '../character/getCharacterAbilityDetails.ts'
import type {
  CharacterAbilityDetail,
} from '../character/getCharacterAbilityDetails.ts'
import './RosterMemberCard.scss'

interface RosterMemberCardProps {
  readonly character: RosterCharacter
  readonly isInCurrentFormation?: boolean
  readonly onSelectActiveSkillBranch?: (
    characterId: string,
  ) => void
}

function getCompactAbilityLabel(
  kind: CharacterAbilityDetail['kind'],
): string {
  switch (kind) {
    case 'basic_attack':
      return '普攻'
    case 'active_skill':
      return '主動'
    case 'passive_ability':
      return '被動'
  }
}

export function RosterMemberCard({
  character,
  isInCurrentFormation = false,
  onSelectActiveSkillBranch,
}: RosterMemberCardProps) {
  const profession = PROFESSIONS.find(
    ({ id }) => id === character.professionId,
  )
  const abilityDetails = getCharacterAbilityDetails(character)

  if (!profession) {
    throw new Error(
      `Cannot render roster member: profession config "${character.professionId}" was not found`,
    )
  }

  return (
    <article
      className="roster-member-card"
      aria-label={`${profession.displayName} ${character.name}`}
    >
      <CharacterPortraitFrame
        character={character}
        rarityId={character.rarity}
        className="roster-member-card__portrait"
      />

      <div className="roster-member-card__identity">
        <div className="roster-member-card__classification">
          <span>{profession.displayName}</span>
          {isInCurrentFormation ? (
            <span className="roster-member-card__formation-badge">
              編隊中
            </span>
          ) : null}
        </div>
        <h3>{character.name}</h3>
        <p>{CHARACTER_STATUS_LABELS[character.status]}</p>
        {requiresActiveSkillBranch(character.activeSkillProgress)
          && onSelectActiveSkillBranch ? (
            <button
              className="roster-member-card__branch-action"
              type="button"
              onClick={() =>
                onSelectActiveSkillBranch(character.id)}
            >
              選分支
            </button>
          ) : null}
      </div>

      <CharacterStatList
        stats={character.stats}
        className="roster-member-card__stats"
      />

      <div className="roster-member-card__details">
        <dl>
          <dt>會費</dt>
          <dd>+${profession.baseDuesPerSecond}/秒</dd>
        </dl>

        <ul
          className="roster-member-card__abilities"
          aria-label={`${character.name}的能力`}
        >
          {abilityDetails.map((ability) => (
            <li key={ability.kind}>
              <CharacterAbilityTooltip
                ability={ability}
                className="roster-member-card__ability-tooltip"
                triggerClassName="roster-member-card__ability-trigger"
              >
                <span>{getCompactAbilityLabel(ability.kind)}</span>
                <strong>{ability.displayName}</strong>
                {ability.level === null ? null : (
                  <small>Lv.{ability.level}</small>
                )}
              </CharacterAbilityTooltip>
            </li>
          ))}
        </ul>
      </div>
    </article>
  )
}
