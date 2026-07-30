import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  FORMATION_CONFIG,
} from '../../configs/combat/formationConfig.ts'
import type {
  RosterCharacter,
} from '../../service/character/characterTypes.ts'
import {
  applyFormationTemplate,
  assignFormationMember,
  getUnavailableFormationCharacterIds,
  moveFormationMember,
  removeFormationMember,
  renameFormation,
  toggleFormationMember,
} from '../../service/combat/formation/formationOperations.ts'
import type {
  FormationData,
  FormationMutationFailureReason,
} from '../../service/combat/formation/formationTypes.ts'
import {
  useRoundStore,
} from '../../store/useRoundStore.ts'
import {
  useAbilityGrowthModal,
} from '../character/abilityGrowthModalContext.ts'
import type {
  RoundStoreState,
} from '../../store/useRoundStore.ts'
import {
  CurrentFormationEditor,
} from './CurrentFormationEditor.tsx'
import {
  FormationRoster,
} from './FormationRoster.tsx'
import {
  FormationTemplateCard,
} from './FormationTemplateCard.tsx'
import './FormationOverlay.scss'

interface FormationDialogProps {
  readonly currentFormation: FormationData
  readonly formationTemplates: readonly FormationData[]
  readonly roster: readonly RosterCharacter[]
  readonly onCancel: () => void
  readonly onCommitCurrentFormation:
    RoundStoreState['commitCurrentFormation']
  readonly onRenameFormationTemplate:
    RoundStoreState['renameFormationTemplate']
  readonly onSaveCurrentFormationAsTemplate:
    RoundStoreState['saveCurrentFormationAsTemplate']
}

function getFormationMutationMessage(
  reason: FormationMutationFailureReason,
): string {
  switch (reason) {
    case 'character_not_found':
      return '找不到要調整的出戰成員。'
    case 'duplicate_character':
      return '同一名角色不能重複加入現正編隊。'
    case 'formation_full':
      return '現正編隊已達人數上限。'
    case 'position_out_of_range':
      return '站位超出可部署範圍。'
  }
}

function getFocusableElements(
  container: HTMLElement,
): readonly HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])',
    ),
  )
}

function FormationDialog({
  currentFormation,
  formationTemplates,
  roster,
  onCancel,
  onCommitCurrentFormation,
  onRenameFormationTemplate,
  onSaveCurrentFormationAsTemplate,
}: FormationDialogProps) {
  const { isAbilityGrowthModalActive } =
    useAbilityGrowthModal()
  const dialogRef = useRef<HTMLElement>(null)
  const [draftFormation, setDraftFormation] =
    useState(currentFormation)
  const [isChoosingOverwrite, setIsChoosingOverwrite] =
    useState(false)
  const [interactionMessage, setInteractionMessage] = useState('')
  const availableCharacterIds = useMemo(
    () => new Set(roster.map(({ id }) => id)),
    [roster],
  )
  const assignedCharacterIds = useMemo(
    () => new Set(
      draftFormation.slots.flatMap(({ characterId }) =>
        characterId === null ? [] : [characterId]),
    ),
    [draftFormation],
  )

  useEffect(() => {
    const dialog = dialogRef.current
    const previouslyFocusedElement =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null

    getFocusableElements(dialog ?? document.body)[0]?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (isAbilityGrowthModalActive()) {
        return
      }

      if (event.key === 'Escape') {
        onCancel()
        return
      }

      if (event.key !== 'Tab' || !dialog) {
        return
      }

      const focusableElements = getFocusableElements(dialog)
      const firstFocusableElement = focusableElements[0]
      const lastFocusableElement = focusableElements.at(-1)

      if (!firstFocusableElement || !lastFocusableElement) {
        event.preventDefault()
        dialog.focus()
        return
      }

      if (
        event.shiftKey
        && document.activeElement === firstFocusableElement
      ) {
        event.preventDefault()
        lastFocusableElement.focus()
      } else if (
        !event.shiftKey
        && document.activeElement === lastFocusableElement
      ) {
        event.preventDefault()
        firstFocusableElement.focus()
      }
    }

    globalThis.addEventListener('keydown', handleKeyDown)

    return () => {
      globalThis.removeEventListener('keydown', handleKeyDown)
      previouslyFocusedElement?.focus()
    }
  }, [isAbilityGrowthModalActive, onCancel])

  const updateFormationFromResult = (
    result: ReturnType<typeof assignFormationMember>,
  ) => {
    if (!result.ok) {
      setInteractionMessage(
        getFormationMutationMessage(result.reason),
      )
      return
    }

    setDraftFormation(result.formation)
    setInteractionMessage('')
  }

  const handleToggleMember = (characterId: string) => {
    updateFormationFromResult(
      toggleFormationMember({
        characterId,
        config: FORMATION_CONFIG,
        formation: draftFormation,
      }),
    )
  }

  const handlePositionCharacter = (
    characterId: string,
    positionX: number,
  ) => {
    const isAlreadyAssigned = assignedCharacterIds.has(characterId)
    const result = isAlreadyAssigned
      ? moveFormationMember({
          characterId,
          config: FORMATION_CONFIG,
          formation: draftFormation,
          positionX,
        })
      : assignFormationMember({
          characterId,
          config: FORMATION_CONFIG,
          formation: draftFormation,
          positionX,
        })

    updateFormationFromResult(result)
  }

  const handleMoveMember = (
    characterId: string,
    positionX: number,
  ) => {
    updateFormationFromResult(
      moveFormationMember({
        characterId,
        config: FORMATION_CONFIG,
        formation: draftFormation,
        positionX,
      }),
    )
  }

  const handleSaveTemplate = () => {
    if (isChoosingOverwrite) {
      setIsChoosingOverwrite(false)
      setInteractionMessage('')
      return
    }

    const result =
      onSaveCurrentFormationAsTemplate(draftFormation)

    if (!result.ok) {
      if (result.reason === 'overwrite_required') {
        setIsChoosingOverwrite(true)
        setInteractionMessage('範本已滿，請選擇要覆蓋的範本。')
      } else {
        setInteractionMessage(
          `範本無法儲存：${result.reason}`,
        )
      }
      return
    }

    setInteractionMessage('已儲存範本，關閉面板後仍會保留。')
  }

  const handleOverwriteTemplate = (templateId: string) => {
    const result = onSaveCurrentFormationAsTemplate(
      draftFormation,
      templateId,
    )

    if (!result.ok) {
      setInteractionMessage(
        result.reason === 'template_not_found'
          ? '找不到要覆蓋的範本。'
          : `範本無法覆蓋：${result.reason}`,
      )
      return
    }

    setIsChoosingOverwrite(false)
    setInteractionMessage('已覆蓋範本，關閉面板後仍會保留。')
  }

  const handleApplyTemplate = (template: FormationData) => {
    const result = applyFormationTemplate({
      availableCharacterIds,
      currentFormationId: draftFormation.id,
      template,
    })

    setDraftFormation(result.formation)
    setInteractionMessage(
      result.unavailableCharacterIds.length > 0
        ? `已套用範本，${result.unavailableCharacterIds.length} 個不可用位置保持空缺。`
        : '已套用範本到現正編隊。',
    )
  }

  const handleCommit = () => {
    const result = onCommitCurrentFormation(draftFormation)

    if (!result.ok) {
      setInteractionMessage(
        `編隊資料無法儲存：${result.reason}`,
      )
    }
  }

  return (
    <div className="formation-overlay">
      <section
        className="formation-overlay__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="formation-overlay-heading"
        ref={dialogRef}
        tabIndex={-1}
      >
        <header className="formation-overlay__heading">
          <div>
            <p className="section-kicker">Formation Desk</p>
            <h2 id="formation-overlay-heading">編隊管理</h2>
          </div>
          <p>
            現正編隊按確認才生效；範本儲存與覆蓋會立即保存。
          </p>
          <button type="button" onClick={onCancel}>
            關閉
          </button>
        </header>

        <div className="formation-overlay__body">
          <div className="formation-overlay__formations">
            <CurrentFormationEditor
              formation={draftFormation}
              roster={roster}
              isChoosingOverwrite={isChoosingOverwrite}
              onMoveMember={handleMoveMember}
              onNameChange={(name) =>
                setDraftFormation((formation) =>
                  renameFormation(formation, name),
                )}
              onPositionCharacter={handlePositionCharacter}
              onRemoveMember={(characterId) => {
                setDraftFormation((formation) =>
                  removeFormationMember(formation, characterId),
                )
                setInteractionMessage('')
              }}
              onSaveTemplate={handleSaveTemplate}
            />

            <div className="formation-overlay__templates">
              {Array.from(
                {
                  length:
                    FORMATION_CONFIG.maxFormationTemplateCount,
                },
                (_, templateIndex) => {
                  const template =
                    formationTemplates[templateIndex]

                  return (
                    <FormationTemplateCard
                      index={templateIndex}
                      isChoosingOverwrite={isChoosingOverwrite}
                      key={template?.id ?? `empty-${templateIndex}`}
                      roster={roster}
                      template={template}
                      unavailableCharacterIds={
                        template
                          ? getUnavailableFormationCharacterIds(
                              template,
                              availableCharacterIds,
                            )
                          : []
                      }
                      onApply={handleApplyTemplate}
                      onNameChange={(templateId, name) => {
                        const result = onRenameFormationTemplate(
                          templateId,
                          name,
                        )

                        if (!result.ok) {
                          setInteractionMessage(
                            '找不到要改名的範本。',
                          )
                        }
                      }}
                      onOverwrite={handleOverwriteTemplate}
                    />
                  )
                },
              )}
            </div>
          </div>

          <FormationRoster
            assignedCharacterIds={assignedCharacterIds}
            roster={roster}
            onToggleMember={handleToggleMember}
          />
        </div>

        <footer className="formation-overlay__footer">
          <p aria-live="polite">{interactionMessage}</p>
          <div>
            <button type="button" onClick={onCancel}>
              取消修改
            </button>
            <button
              className="formation-overlay__confirm"
              type="button"
              onClick={handleCommit}
            >
              確認編隊
            </button>
          </div>
        </footer>
      </section>
    </div>
  )
}

export function FormationOverlay() {
  const isOpen = useRoundStore(
    (state) => state.isFormationOverlayOpen,
  )
  const currentFormation = useRoundStore(
    (state) => state.currentFormation,
  )
  const formationTemplates = useRoundStore(
    (state) => state.formationTemplates,
  )
  const roster = useRoundStore((state) => state.roster)
  const closeFormationOverlay = useRoundStore(
    (state) => state.closeFormationOverlay,
  )
  const commitCurrentFormation = useRoundStore(
    (state) => state.commitCurrentFormation,
  )
  const saveCurrentFormationAsTemplate = useRoundStore(
    (state) => state.saveCurrentFormationAsTemplate,
  )
  const renameFormationTemplate = useRoundStore(
    (state) => state.renameFormationTemplate,
  )

  if (!isOpen) {
    return null
  }

  return (
    <FormationDialog
      currentFormation={currentFormation}
      formationTemplates={formationTemplates}
      roster={roster}
      onCancel={closeFormationOverlay}
      onCommitCurrentFormation={commitCurrentFormation}
      onRenameFormationTemplate={renameFormationTemplate}
      onSaveCurrentFormationAsTemplate={
        saveCurrentFormationAsTemplate
      }
    />
  )
}
