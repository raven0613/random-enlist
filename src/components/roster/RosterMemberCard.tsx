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
import type {
  CharacterAbilityDetail,
} from '../character/getCharacterAbilityDetails.ts'
import {
  getRosterMemberCardPresentation,
} from './rosterMemberCardPresentation.ts'
import './RosterMemberCard.scss'

interface RosterMemberCardProps {
  readonly character: RosterCharacter
  readonly isInCurrentFormation?: boolean
  readonly presentation?: 'compact' | 'detailed'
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
  presentation = 'compact',
  onSelectActiveSkillBranch,
}: RosterMemberCardProps) {
  const cardPresentation =
    getRosterMemberCardPresentation(character)

  return (
    <article
      className={[
        'roster-member-card',
        `roster-member-card--${presentation}`,
      ].join(' ')}
      aria-label={
        `${cardPresentation.profession.displayName} ${character.name}`
      }
    >
      <CharacterPortraitFrame
        character={character}
        rarityId={character.rarity}
        className="roster-member-card__portrait"
      />

      <div className="roster-member-card__identity">
        <div className="roster-member-card__classification">
          <span>{cardPresentation.profession.displayName}</span>
          {isInCurrentFormation ? (
            <span className="roster-member-card__formation-badge">
              編隊中
            </span>
          ) : null}
          <dl>
            <dt>會費</dt>
            <dd>+${cardPresentation.duesPerSecond}/秒</dd>
          </dl>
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
        items={cardPresentation.stats}
        className="roster-member-card__stats"
      />

      <div className="roster-member-card__details">
        <ul
          className="roster-member-card__abilities"
          aria-label={`${character.name}的能力`}
        >
          {cardPresentation.abilities.map((ability) => (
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
