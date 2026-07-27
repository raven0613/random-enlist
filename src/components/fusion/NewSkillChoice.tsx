import {
  ACTIVE_SKILLS,
} from '../../configs/combat/activeSkills.ts'
import {
  PASSIVE_ABILITIES,
} from '../../configs/combat/passiveAbilities.ts'
import type {
  FusionNewSkillChoice,
  PendingRosterFusionResult,
} from '../../service/fusion/fusionTypes.ts'
import {
  getCharacterAbilityDetails,
} from '../character/getCharacterAbilityDetails.ts'

interface NewSkillChoiceProps {
  readonly pendingResult: PendingRosterFusionResult
  readonly interactionMessage: string
  readonly onChoose: (choice: FusionNewSkillChoice) => void
}

function getSkillNames(
  pendingResult: PendingRosterFusionResult,
): {
  readonly typeName: string
  readonly originalName: string
  readonly newName: string
} {
  const { newSkill, preview } = pendingResult
  const originalAbilityKind = newSkill.type === 'active'
    ? 'active_skill'
    : 'passive_ability'
  const originalAbility = getCharacterAbilityDetails(
    preview.mainCharacter,
  ).find(({ kind }) => kind === originalAbilityKind)
  const newAbility = newSkill.type === 'active'
    ? ACTIVE_SKILLS.find(({ id }) => id === newSkill.id)
    : PASSIVE_ABILITIES.find(({ id }) => id === newSkill.id)

  if (!originalAbility || !newAbility) {
    throw new Error(
      `Cannot render new fusion skill choice: ${newSkill.type} ability config was not found`,
    )
  }

  return {
    typeName: newSkill.type === 'active' ? '主動技能' : '被動能力',
    originalName: originalAbility.displayName,
    newName: newAbility.displayName,
  }
}

export function NewSkillChoice({
  pendingResult,
  interactionMessage,
  onChoose,
}: NewSkillChoiceProps) {
  const names = getSkillNames(pendingResult)
  const settledProgress =
    pendingResult.preview.projectedSkillProgress
  const requiresBranchAfterChoice =
    pendingResult.newSkill.type === 'active'
    && settledProgress.level >= 5

  return (
    <div className="new-skill-choice">
      <p className="section-kicker">Unexpected Discovery</p>
      <h3>發現新的{names.typeName}</h3>
      <p>
        結果已固定，現在必須二選一。此階段不可取消或重新抽取。
        {requiresBranchAfterChoice
          ? ' 最終採用的技能若沒有既有分支，接著必須完成 A／B／C 選擇。'
          : ''}
      </p>

      <div className="new-skill-choice__options">
        <article>
          <span>保留原本的{names.typeName}</span>
          <h4>{names.originalName}</h4>
          <p>
            保留原技能套用本次經驗後的
            {' '}Lv.{settledProgress.level}，
            目前經驗為 {settledProgress.experience} EXP。
          </p>
          <button
            type="button"
            onClick={() => onChoose('keep_original')}
          >
            保留已升級的原技能
          </button>
        </article>

        <article>
          <span>接受新的{names.typeName}</span>
          <h4>{names.newName}</h4>
          <p>
            新技能繼承原{names.typeName}結算後的
            {' '}Lv.{settledProgress.level}，目前經驗歸零。
            本次完整經驗仍計入角色的終身受灌經驗。
          </p>
          <button
            className="new-skill-choice__accept"
            type="button"
            onClick={() => onChoose('accept_new')}
          >
            接受同等級的新技能
          </button>
        </article>
      </div>

      <p className="new-skill-choice__message" aria-live="assertive">
        {interactionMessage}
      </p>
    </div>
  )
}
