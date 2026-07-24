import {
  ACTIVE_SKILLS,
} from '../../configs/combat/activeSkills.ts'
import {
  BASIC_ATTACKS,
} from '../../configs/combat/basicAttacks.ts'
import {
  PASSIVE_ABILITIES,
} from '../../configs/combat/passiveAbilities.ts'
import {
  PROFESSIONS,
} from '../../configs/character/professions.ts'
import type {
  CandidateCharacter,
  CharacterStatus,
  RosterCharacter,
} from '../../service/character/characterTypes.ts'
import {
  formatActiveSkill,
  formatBasicAttack,
  formatPassiveAbility,
} from './characterDisplayText.ts'
import './CharacterSummary.scss'

interface CharacterSummaryProps {
  readonly character: CandidateCharacter | RosterCharacter
}

interface IdentifiableConfig {
  readonly id: string
}

const CHARACTER_STATUS_LABELS: Readonly<Record<CharacterStatus, string>> = {
  candidate: '候選',
  idle: '閒置',
  working: '工作中',
  fighting: '戰鬥中',
  reserve: '候補',
  training: '訓練中',
  dispatching: '派遣中',
  preparing_fusion: '合成準備',
  recovering: '休養中',
  champion_member: '冠軍隊成員',
}

function findRequiredConfig<Config extends IdentifiableConfig>(
  configs: readonly Config[],
  configId: string,
  configName: string,
): Config {
  const config = configs.find(({ id }) => id === configId)

  if (!config) {
    throw new Error(
      `Cannot render character: ${configName} config "${configId}" was not found`,
    )
  }

  return config
}

export function CharacterSummary({
  character,
}: CharacterSummaryProps) {
  const profession = findRequiredConfig(
    PROFESSIONS,
    character.professionId,
    'profession',
  )
  const basicAttack = findRequiredConfig(
    BASIC_ATTACKS,
    character.basicAttackId,
    'basic attack',
  )
  const activeSkill = findRequiredConfig(
    ACTIVE_SKILLS,
    character.activeSkillId,
    'active skill',
  )
  const passiveAbility = findRequiredConfig(
    PASSIVE_ABILITIES,
    character.passiveAbilityId,
    'passive ability',
  )

  return (
    <article
      className="character-summary"
      aria-label={`${profession.displayName} ${character.name}`}
    >
      <div className="character-summary__heading">
        <div className="character-summary__portrait" aria-hidden="true">
          {character.name}
        </div>

        <div>
          <p className="character-summary__profession">
            {profession.displayName}
          </p>
          <h3>{character.name}</h3>
          <p className="character-summary__status">
            {CHARACTER_STATUS_LABELS[character.status]}
          </p>
        </div>

        <div className="character-summary__dues">
          <span>會費</span>
          <strong>${profession.baseDuesPerSecond}/秒</strong>
        </div>
      </div>

      <dl className="character-summary__stats">
        <div>
          <dt>生命</dt>
          <dd>{character.stats.health}</dd>
        </div>
        <div>
          <dt>攻擊</dt>
          <dd>{character.stats.attack}</dd>
        </div>
        <div>
          <dt>防禦</dt>
          <dd>{character.stats.defense}</dd>
        </div>
        <div>
          <dt>攻速</dt>
          <dd>{character.stats.attacksPerSecond}/秒</dd>
        </div>
        <div>
          <dt>移速</dt>
          <dd>{character.stats.movementSpeed}</dd>
        </div>
      </dl>

      <div className="character-summary__abilities">
        <section>
          <span>普通攻擊</span>
          <strong>{basicAttack.displayName}</strong>
          <p>{formatBasicAttack(basicAttack)}</p>
        </section>
        <section>
          <span>主動技能 · {activeSkill.cooldownSeconds} 秒</span>
          <strong>{activeSkill.displayName}</strong>
          <p>{formatActiveSkill(activeSkill)}</p>
        </section>
        <section>
          <span>被動能力</span>
          <strong>{passiveAbility.displayName}</strong>
          <p>{formatPassiveAbility(passiveAbility)}</p>
        </section>
      </div>
    </article>
  )
}
