import type {
  CSSProperties,
} from 'react'
import {
  CharacterPortraitFrame,
} from '../../character/CharacterPortraitFrame.tsx'
import type {
  BattlePartyMemberPresentation,
} from './battleHudPresentation.ts'

interface BattlePartyMemberStatusProps {
  readonly member: BattlePartyMemberPresentation
}

function createProgressStyle(ratio: number): CSSProperties {
  return {
    width: `${ratio * 100}%`,
  }
}

export function BattlePartyMemberStatus({
  member,
}: BattlePartyMemberStatusProps) {
  const roundedCurrentHealth = Math.round(member.currentHealth)
  const roundedMaximumHealth = Math.round(member.maximumHealth)
  const roundedSkillProgress = Math.round(
    member.skillRatio * 100,
  )

  return (
    <article
      className={[
        'battle-party-member',
        member.isAlive
          ? ''
          : 'battle-party-member--defeated',
      ].filter(Boolean).join(' ')}
      aria-label={
        `${member.displayName}，生命 ${roundedCurrentHealth}`
        + `／${roundedMaximumHealth}，`
        + `技能蓄積 ${roundedSkillProgress}%`
        + (member.isAlive ? '' : '，已倒下')
      }
    >
      <div className="battle-party-member__portrait-shell">
        {member.portraitId && member.rarity ? (
          <CharacterPortraitFrame
            character={{
              name: member.displayName,
              portraitId: member.portraitId,
            }}
            rarityId={member.rarity}
            className="battle-party-member__portrait"
            showRarityLabel={false}
          />
        ) : (
          <div
            className="battle-party-member__portrait-fallback"
            role="img"
            aria-label={`${member.displayName}的角色圖片缺失`}
          >
            ?
          </div>
        )}
        {!member.isAlive ? (
          <strong className="battle-party-member__defeated">
            倒下
          </strong>
        ) : null}
      </div>

      <strong
        className="battle-party-member__name"
        title={member.displayName}
      >
        {member.displayName}
      </strong>

      <div className="battle-party-member__meter">
        <div className="battle-party-member__meter-label">
          <span>HP</span>
          <strong>
            {roundedCurrentHealth}/{roundedMaximumHealth}
          </strong>
        </div>
        <div
          className="battle-party-member__track"
          role="meter"
          aria-label={`${member.displayName}的生命`}
          aria-valuemin={0}
          aria-valuemax={roundedMaximumHealth}
          aria-valuenow={roundedCurrentHealth}
        >
          <span
            className="battle-party-member__fill battle-party-member__fill--health"
            style={createProgressStyle(member.healthRatio)}
          />
        </div>
      </div>

      <div className="battle-party-member__meter">
        <div
          className="battle-party-member__track battle-party-member__track--skill"
          role="meter"
          aria-label={`${member.displayName}的技能蓄積`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={roundedSkillProgress}
        >
          <span
            className="battle-party-member__fill battle-party-member__fill--skill"
            style={createProgressStyle(member.skillRatio)}
          />
        </div>
      </div>
    </article>
  )
}
