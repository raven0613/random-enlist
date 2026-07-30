import type {
  SkillProgress,
} from '../../service/character/characterTypes.ts'
import type {
  RosterFusionPreview as RosterFusionPreviewData,
  RosterFusionPreviewResult,
} from '../../service/fusion/fusionTypes.ts'
import {
  AbilityGrowthButton,
} from '../character/AbilityGrowthButton.tsx'
import {
  getFusionSkillPresentation,
} from './fusionSkillPresentation.ts'

interface FusionPreviewProps {
  readonly previewResult: RosterFusionPreviewResult
  readonly interactionMessage: string
  readonly onConfirm: () => void
}

function formatProgress(
  progress: SkillProgress,
  maximumLevel: number,
  experienceRequiredForNextLevel: number | null,
): string {
  const levelText = `Lv.${progress.level}/${maximumLevel}`

  return experienceRequiredForNextLevel === null
    ? `${levelText} · MAX`
    : `${levelText} · ${progress.experience}/${experienceRequiredForNextLevel} EXP`
}

function getTargetSkillPresentation(
  preview: RosterFusionPreviewData,
) {
  const isActive = preview.targetSkillType === 'active'

  return getFusionSkillPresentation({
    abilityId: isActive
      ? preview.mainCharacter.activeSkillId
      : preview.mainCharacter.passiveAbilityId,
    activeBranch: isActive
      ? preview.mainCharacter.activeSkillProgress.branch
      : null,
    progress: preview.projectedSkillProgress,
    type: preview.targetSkillType,
  })
}

export function FusionPreview({
  previewResult,
  interactionMessage,
  onConfirm,
}: FusionPreviewProps) {
  if (!previewResult.ok) {
    return (
      <aside className="fusion-preview">
        <p className="section-kicker">Fusion Estimate</p>
        <h3>合成預覽</h3>
        <p className="fusion-preview__empty">
          完成左側三項選擇後，這裡會顯示完整結算。
        </p>
        <p className="fusion-preview__message" aria-live="polite">
          {interactionMessage}
        </p>
        <button type="button" disabled>
          確認合成
        </button>
      </aside>
    )
  }

  const { preview } = previewResult
  const targetSkill = getTargetSkillPresentation(preview)
  const chanceFormatter = new Intl.NumberFormat('zh-TW', {
    style: 'percent',
    maximumFractionDigits: 2,
  })
  const currentActiveSkillBranch =
    preview.targetSkillType === 'active'
      ? preview.mainCharacter.activeSkillProgress.branch
      : null
  const willRequireActiveSkillBranch =
    preview.targetSkillType === 'active'
    && preview.projectedSkillProgress.level >= 5
    && currentActiveSkillBranch === null
  const acceptingNewActiveSkillWouldRequireBranch =
    preview.targetSkillType === 'active'
    && preview.projectedSkillProgress.level >= 5
    && currentActiveSkillBranch !== null

  return (
    <aside className="fusion-preview">
      <p className="section-kicker">Fusion Estimate</p>
      <h3>合成預覽</h3>

      <dl>
        <div>
          <dt>保留主體</dt>
          <dd>{preview.mainCharacter.name}</dd>
        </div>
        <div>
          <dt>永久消失</dt>
          <dd>{preview.materials.length} 名材料角色</dd>
        </div>
        <div>
          <dt>釋放席位</dt>
          <dd>{preview.releasedRosterCapacity} 席</dd>
        </div>
        <div>
          <dt>失去會費</dt>
          <dd>-${preview.totalLostDuesPerSecond}/秒</dd>
        </div>
        <div>
          <dt>技能經驗</dt>
          <dd>+{preview.totalSkillExperience} EXP</dd>
        </div>
        <div>
          <dt>新技能機率</dt>
          <dd>
            {chanceFormatter.format(
              preview.newSkillDiscoveryChance,
            )}
          </dd>
        </div>
      </dl>

      <div className="fusion-preview__progress">
        <strong>
          {preview.targetSkillType === 'active' ? '主動' : '被動'}
          {' · '}
          {targetSkill.displayName}
        </strong>
        <span>
          {formatProgress(
            preview.currentSkillProgress,
            preview.maximumSkillLevel,
            preview.currentExperienceRequiredForNextLevel,
          )}
          {currentActiveSkillBranch
            ? ` · 分支 ${currentActiveSkillBranch}`
            : ''}
        </span>
        <b aria-hidden="true">↓</b>
        <span>
          {formatProgress(
            preview.projectedSkillProgress,
            preview.maximumSkillLevel,
            preview.projectedExperienceRequiredForNextLevel,
          )}
        </span>
        <p>{targetSkill.description}</p>
        {targetSkill.nextLevelDescription ? (
          <small>
            下一級改變：{targetSkill.nextLevelDescription}
          </small>
        ) : null}
        <AbilityGrowthButton
          abilityId={targetSkill.abilityId}
          currentBranch={targetSkill.currentBranch}
          displayName={targetSkill.displayName}
          kind={
            targetSkill.type === 'active'
              ? 'active_skill'
              : 'passive_ability'
          }
        />
      </div>

      <ul className="fusion-preview__materials">
        {preview.materials.map((material) => (
          <li key={material.character.id}>
            <span>{material.character.name}</span>
            <small>
              {material.character.status === 'candidate'
                ? '候選人 · 不占席位'
                : `正式角色 · 失去 $${material.duesPerSecond}/秒`}
            </small>
            <strong>
              基本 {material.baseSkillExperience}
              {' + '}
              回收 {material.recoveredSkillExperience}
              {' = '}
              {material.skillExperience} EXP
            </strong>
          </li>
        ))}
      </ul>

      <p className="fusion-preview__warning">
        {willRequireActiveSkillBranch
          ? '這次會到達主動技能 Lv5；確認後必須完成 A／B／C 分支選擇，材料才會結算。'
          : acceptingNewActiveSkillWouldRequireBranch
            ? '若發現並接受 Lv5 以上的新主動技能，新技能不繼承原分支，需再完成 A／B／C 選擇。'
          : '確認後不可取消。若發現新技能，需完成二選一才會結算。'}
      </p>
      <p className="fusion-preview__message" aria-live="polite">
        {interactionMessage}
      </p>
      <button
        className="fusion-preview__confirm"
        type="button"
        onClick={onConfirm}
      >
        確認合成
      </button>
    </aside>
  )
}
