import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type {
  ActiveSkillBranch,
} from '../../configs/combat/activeSkills.ts'
import type {
  FusionNewSkillChoice,
  RosterFusionFailureReason,
} from '../../service/fusion/fusionTypes.ts'
import {
  getFormationCharacterIds,
} from '../../service/combat/formation/formationOperations.ts'
import {
  getUnavailableFusionCharacterIds,
} from '../../service/fusion/getUnavailableFusionCharacterIds.ts'
import {
  useRoundStore,
} from '../../store/useRoundStore.ts'
import {
  ActiveSkillBranchChoice,
} from './ActiveSkillBranchChoice.tsx'
import {
  FusionPreview,
} from './FusionPreview.tsx'
import {
  FusionSelection,
} from './FusionSelection.tsx'
import {
  NewSkillChoice,
} from './NewSkillChoice.tsx'
import {
  getCharacterAbilityGrowth,
} from '../character/getCharacterAbilityGrowth.ts'
import {
  useAbilityGrowthModal,
} from '../character/abilityGrowthModalContext.ts'
import {
  getFusionSkillPresentation,
} from './fusionSkillPresentation.ts'
import {
  SkillUpgradeResult,
} from './SkillUpgradeResult.tsx'
import type {
  SkillUpgradeResultData,
} from './SkillUpgradeResult.tsx'
import './FusionOverlay.scss'

function getFailureMessage(
  reason:
    | RosterFusionFailureReason
    | 'fusion_not_configuring'
    | 'new_skill_choice_pending'
    | 'active_skill_branch_choice_pending'
    | 'no_new_skill_choice_pending'
    | 'no_active_skill_branch_choice_pending'
    | 'character_not_found'
    | 'active_skill_branch_not_required',
): string {
  switch (reason) {
    case 'main_character_not_selected':
      return '請先選擇合成後要保留的主體角色。'
    case 'main_character_not_found':
      return '找不到主體角色，請重新選擇。'
    case 'main_character_unavailable':
      return '主體角色正在戰鬥，現在不能合成。'
    case 'material_required':
      return '請至少選擇一名角色作為材料。'
    case 'duplicate_material':
      return '同一名角色不能重複作為材料。'
    case 'main_character_is_material':
      return '主體角色不能同時成為材料。'
    case 'material_not_found':
      return '至少一名材料角色已不存在，無法提交。'
    case 'material_unavailable':
      return '至少一名材料角色正在戰鬥，現在不能合成。'
    case 'candidate_batch_not_found':
      return '候選批次已不存在，請返回履歷畫面重新確認。'
    case 'candidate_not_found':
      return '選定的候選人已不在目前批次中。'
    case 'target_skill_not_selected':
      return '請選擇要灌入經驗的主動技能或被動能力。'
    case 'target_skill_maximum_level':
      return '選定的技能已滿級，不能再灌入經驗。'
    case 'fusion_not_configuring':
      return '目前不在可確認的合成階段。'
    case 'new_skill_choice_pending':
      return '新技能結果已固定，請完成二選一。'
    case 'active_skill_branch_choice_pending':
      return '主動技能分支尚未選定。'
    case 'no_new_skill_choice_pending':
      return '目前沒有待處理的新技能選擇。'
    case 'no_active_skill_branch_choice_pending':
      return '目前沒有待處理的主動技能分支。'
    case 'character_not_found':
      return '待選分支的角色已不存在。'
    case 'active_skill_branch_not_required':
      return '這名角色目前不需要選擇主動技能分支。'
  }
}

export function FusionOverlay() {
  const { isAbilityGrowthModalActive } =
    useAbilityGrowthModal()
  const dialogRef = useRef<HTMLElement>(null)
  const upgradeContextRef = useRef<{
    readonly characterId: string
    readonly characterName: string
    readonly fromLevel: number
    readonly type: 'active' | 'passive'
  } | null>(null)
  const [interactionMessage, setInteractionMessage] = useState('')
  const [skillUpgradeResult, setSkillUpgradeResult] =
    useState<SkillUpgradeResultData | null>(null)
  const fusionPhase = useRoundStore((state) => state.fusionPhase)
  const roster = useRoundStore((state) => state.roster)
  const battleStatus = useRoundStore((state) => state.battleStatus)
  const currentFormation = useRoundStore(
    (state) => state.currentFormation,
  )
  const recruitmentPhase = useRoundStore(
    (state) => state.recruitmentPhase,
  )
  const closeFusion = useRoundStore((state) => state.closeFusion)
  const selectFusionMainCharacter = useRoundStore(
    (state) => state.selectFusionMainCharacter,
  )
  const toggleFusionRosterMaterial = useRoundStore(
    (state) => state.toggleFusionRosterMaterial,
  )
  const selectFusionCandidateMaterial = useRoundStore(
    (state) => state.selectFusionCandidateMaterial,
  )
  const selectFusionTargetSkill = useRoundStore(
    (state) => state.selectFusionTargetSkill,
  )
  const getFusionPreview = useRoundStore(
    (state) => state.getFusionPreview,
  )
  const confirmFusion = useRoundStore(
    (state) => state.confirmFusion,
  )
  const resolveFusionNewSkill = useRoundStore(
    (state) => state.resolveFusionNewSkill,
  )
  const resolveFusionActiveSkillBranch = useRoundStore(
    (state) => state.resolveFusionActiveSkillBranch,
  )
  const assignedCharacterIds = useMemo(
    () => new Set(
      getFormationCharacterIds(currentFormation),
    ),
    [currentFormation],
  )

  useEffect(() => {
    if (fusionPhase.status === 'closed') {
      upgradeContextRef.current = null
      return
    }

    const previouslyFocusedElement =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    dialogRef.current?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === 'Escape'
        && !isAbilityGrowthModalActive()
        && fusionPhase.status === 'configuring'
      ) {
        upgradeContextRef.current = null
        setInteractionMessage('')
        closeFusion()
      }
    }

    globalThis.addEventListener('keydown', handleKeyDown)

    return () => {
      globalThis.removeEventListener('keydown', handleKeyDown)
      previouslyFocusedElement?.focus()
    }
  }, [
    closeFusion,
    fusionPhase.status,
    isAbilityGrowthModalActive,
  ])

  const unavailableCharacterIds =
    getUnavailableFusionCharacterIds({
      battleStatus,
      currentFormation,
    })
  const previewResult = fusionPhase.status === 'configuring'
    ? getFusionPreview()
    : null
  const candidates =
    recruitmentPhase.status === 'choosing_candidate'
      ? recruitmentPhase.batch.candidates
      : []

  const finalizeSkillUpgradeResult = () => {
    const context = upgradeContextRef.current
    const state = useRoundStore.getState()

    if (!context || state.fusionPhase.status !== 'closed') {
      return
    }

    const character = state.roster.find(
      ({ id }) => id === context.characterId,
    )

    if (!character) {
      upgradeContextRef.current = null
      return
    }

    const isActive = context.type === 'active'
    const progress = isActive
      ? character.activeSkillProgress
      : character.passiveAbilityProgress
    const abilityId = isActive
      ? character.activeSkillId
      : character.passiveAbilityId
    const presentation = getFusionSkillPresentation({
      abilityId,
      activeBranch: isActive
        ? character.activeSkillProgress.branch
        : null,
      progress,
      type: context.type,
    })
    const growth = isActive
      ? getCharacterAbilityGrowth({
          kind: 'active_skill',
          skillId: abilityId,
        })
      : getCharacterAbilityGrowth({
          kind: 'passive_ability',
          skillId: abilityId,
        })
    const levelEffects = growth.kind === 'passive_ability'
      ? growth.levels
      : [
          ...growth.commonLevels,
          ...growth.branches
            .filter(
              ({ branch }) =>
                branch === character.activeSkillProgress.branch,
            )
            .flatMap(({ levels }) => levels),
        ]

    setSkillUpgradeResult({
      abilityId,
      characterName: context.characterName,
      currentBranch: isActive
        ? character.activeSkillProgress.branch
        : null,
      description: presentation.description,
      displayName: presentation.displayName,
      fromLevel: context.fromLevel,
      gainedLevelEffects: levelEffects.filter(
        ({ level }) =>
          level > context.fromLevel
          && level <= progress.level,
      ).map(({ level, changeDescription }) => ({
        level,
        description: changeDescription,
      })),
      kind: isActive ? 'active_skill' : 'passive_ability',
      toLevel: progress.level,
    })
    upgradeContextRef.current = null
  }

  const handleConfirm = () => {
    if (
      previewResult?.ok
      && previewResult.preview.levelsGained > 0
    ) {
      upgradeContextRef.current = {
        characterId: previewResult.preview.mainCharacter.id,
        characterName:
          previewResult.preview.mainCharacter.name,
        fromLevel:
          previewResult.preview.currentSkillProgress.level,
        type: previewResult.preview.targetSkillType,
      }
    } else {
      upgradeContextRef.current = null
    }

    const result = confirmFusion()

    if (!result.ok) {
      upgradeContextRef.current = null
      setInteractionMessage(getFailureMessage(result.reason))
      return
    }

    setInteractionMessage('')
    finalizeSkillUpgradeResult()
  }

  const handleNewSkillChoice = (
    choice: FusionNewSkillChoice,
  ) => {
    const result = resolveFusionNewSkill(choice)

    if (!result.ok) {
      setInteractionMessage(getFailureMessage(result.reason))
      return
    }

    setInteractionMessage('')
    finalizeSkillUpgradeResult()
  }

  const handleActiveSkillBranchChoice = (
    branch: ActiveSkillBranch,
  ) => {
    const result = resolveFusionActiveSkillBranch(branch)

    if (!result.ok) {
      setInteractionMessage(getFailureMessage(result.reason))
      return
    }

    setInteractionMessage('')
    finalizeSkillUpgradeResult()
  }

  const branchChoiceCharacter =
    fusionPhase.status
      === 'awaiting_active_skill_branch_choice'
      ? fusionPhase.source === 'fusion'
        ? fusionPhase.pendingResult.settledMainCharacter
        : roster.find(
            ({ id }) => id === fusionPhase.characterId,
          ) ?? null
      : null

  if (fusionPhase.status === 'closed') {
    return skillUpgradeResult ? (
      <SkillUpgradeResult
        result={skillUpgradeResult}
        onClose={() => setSkillUpgradeResult(null)}
      />
    ) : null
  }

  return (
    <div className="fusion-overlay">
      <section
        className="fusion-overlay__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="fusion-overlay-heading"
        ref={dialogRef}
        tabIndex={-1}
      >
        <header className="fusion-overlay__heading">
          <div>
            <p className="section-kicker">Character Fusion</p>
            <h2 id="fusion-overlay-heading">
              {fusionPhase.status === 'configuring'
                ? '正式角色合成'
                : fusionPhase.status === 'awaiting_new_skill_choice'
                  ? '新技能選擇'
                  : '主動技能分支'}
            </h2>
          </div>
          <p>
            {fusionPhase.status === 'configuring'
              ? '保留一名主體，投入多名正式角色，將通用技能經驗集中到一項技能。'
              : fusionPhase.status === 'awaiting_new_skill_choice'
                || fusionPhase.source === 'fusion'
                ? '合成結果已鎖定，完成選擇後才會移除材料並提交。'
                : '這名既有角色需要完成一次分支補選，完成前不能進入戰鬥。'}
          </p>
          {fusionPhase.status === 'configuring' ? (
            <button
              type="button"
              onClick={() => {
                upgradeContextRef.current = null
                setInteractionMessage('')
                closeFusion()
              }}
            >
              關閉
            </button>
          ) : (
            <strong>不可取消</strong>
          )}
        </header>

        {fusionPhase.status === 'configuring' && previewResult ? (
          <div className="fusion-overlay__body">
            <FusionSelection
              assignedCharacterIds={assignedCharacterIds}
              candidates={candidates}
              roster={roster}
              selection={fusionPhase.selection}
              unavailableCharacterIds={
                unavailableCharacterIds
              }
              onMainCharacterChange={(characterId) => {
                selectFusionMainCharacter(characterId)
                setInteractionMessage('')
              }}
              onCandidateMaterialChange={(candidateId) => {
                selectFusionCandidateMaterial(candidateId)
                setInteractionMessage('')
              }}
              onMaterialToggle={(characterId) => {
                toggleFusionRosterMaterial(characterId)
                setInteractionMessage('')
              }}
              onTargetSkillChange={(targetSkillType) => {
                selectFusionTargetSkill(targetSkillType)
                setInteractionMessage('')
              }}
            />
            <FusionPreview
              previewResult={previewResult}
              interactionMessage={
                interactionMessage
                || (
                  previewResult.ok
                    ? ''
                    : getFailureMessage(previewResult.reason)
                )
              }
              onConfirm={handleConfirm}
            />
          </div>
        ) : fusionPhase.status === 'awaiting_new_skill_choice' ? (
          <NewSkillChoice
            pendingResult={fusionPhase.pendingResult}
            interactionMessage={interactionMessage}
            onChoose={handleNewSkillChoice}
          />
        ) : branchChoiceCharacter ? (
          <ActiveSkillBranchChoice
            character={branchChoiceCharacter}
            interactionMessage={interactionMessage}
            onChoose={handleActiveSkillBranchChoice}
          />
        ) : (
          <p role="alert" className="fusion-overlay__missing-result">
            待選分支的角色已不存在，無法完成選擇。
          </p>
        )}
      </section>
    </div>
  )
}
