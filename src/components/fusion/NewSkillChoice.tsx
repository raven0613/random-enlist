import type {
  FusionNewSkillChoice,
  PendingRosterFusionResult,
} from '../../service/fusion/fusionTypes.ts'
import {
  AbilityGrowthButton,
} from '../character/AbilityGrowthButton.tsx'
import {
  getFusionSkillPresentation,
} from './fusionSkillPresentation.ts'

interface NewSkillChoiceProps {
  readonly pendingResult: PendingRosterFusionResult
  readonly interactionMessage: string
  readonly onChoose: (choice: FusionNewSkillChoice) => void
}

function getSkillOptions(
  pendingResult: PendingRosterFusionResult,
): {
  readonly typeName: string
  readonly original: ReturnType<typeof getFusionSkillPresentation>
  readonly discovered: ReturnType<typeof getFusionSkillPresentation>
} {
  const { newSkill, preview } = pendingResult
  const isActive = newSkill.type === 'active'
  const progress = preview.projectedSkillProgress

  return {
    typeName: isActive ? '主動技能' : '被動能力',
    original: getFusionSkillPresentation({
      abilityId: isActive
        ? preview.mainCharacter.activeSkillId
        : preview.mainCharacter.passiveAbilityId,
      activeBranch: isActive
        ? preview.mainCharacter.activeSkillProgress.branch
        : null,
      progress,
      type: newSkill.type,
    }),
    discovered: getFusionSkillPresentation({
      abilityId: newSkill.id,
      activeBranch: null,
      progress,
      type: newSkill.type,
    }),
  }
}

export function NewSkillChoice({
  pendingResult,
  interactionMessage,
  onChoose,
}: NewSkillChoiceProps) {
  const options = getSkillOptions(pendingResult)
  const settledProgress =
    pendingResult.preview.projectedSkillProgress
  const requiresBranchAfterChoice =
    pendingResult.newSkill.type === 'active'
    && settledProgress.level >= 5

  return (
    <div className="new-skill-choice">
      <p className="section-kicker">Unexpected Discovery</p>
      <h3>發現新的{options.typeName}</h3>
      <p>
        結果已固定，現在必須二選一。此階段不可取消或重新抽取。
        {requiresBranchAfterChoice
          ? ' 最終採用的技能若沒有既有分支，接著必須完成 A／B／C 選擇。'
          : ''}
      </p>

      <div className="new-skill-choice__options">
        <article>
          <span>保留原本的{options.typeName}</span>
          <h4>
            {options.original.displayName}
            {' '}Lv.{options.original.level}
          </h4>
          <p>{options.original.description}</p>
          {options.original.nextLevelDescription ? (
            <small>
              下一級改變：{options.original.nextLevelDescription}
            </small>
          ) : null}
          <AbilityGrowthButton
            abilityId={options.original.abilityId}
            currentBranch={options.original.currentBranch}
            displayName={options.original.displayName}
            kind={
              options.original.type === 'active'
                ? 'active_skill'
                : 'passive_ability'
            }
          />
          <button
            type="button"
            onClick={() => onChoose('keep_original')}
          >
            保留已升級的原技能
          </button>
        </article>

        <article>
          <span>接受新的{options.typeName}</span>
          <h4>
            {options.discovered.displayName}
            {' '}Lv.{options.discovered.level}
          </h4>
          <p>{options.discovered.description}</p>
          {options.discovered.nextLevelDescription ? (
            <small>
              下一級改變：{options.discovered.nextLevelDescription}
            </small>
          ) : null}
          <AbilityGrowthButton
            abilityId={options.discovered.abilityId}
            currentBranch={options.discovered.currentBranch}
            displayName={options.discovered.displayName}
            kind={
              options.discovered.type === 'active'
                ? 'active_skill'
                : 'passive_ability'
            }
          />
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
