import type {
  RosterCharacter,
} from '../../service/character/characterTypes.ts'
import type {
  FormationData,
} from '../../service/combat/formation/formationTypes.ts'
import './FormationTemplateCard.scss'

interface FormationTemplateCardProps {
  readonly index: number
  readonly isChoosingOverwrite: boolean
  readonly roster: readonly RosterCharacter[]
  readonly template?: FormationData
  readonly unavailableCharacterIds: readonly string[]
  readonly onApply: (template: FormationData) => void
  readonly onNameChange: (
    templateId: string,
    name: string,
  ) => void
  readonly onOverwrite: (templateId: string) => void
}

export function FormationTemplateCard({
  index,
  isChoosingOverwrite,
  roster,
  template,
  unavailableCharacterIds,
  onApply,
  onNameChange,
  onOverwrite,
}: FormationTemplateCardProps) {
  if (!template) {
    return (
      <article className="formation-template-card formation-template-card--empty">
        <span>範本 {index + 1}</span>
        <strong>尚未儲存</strong>
        <p>使用上方現正編隊建立這份範本。</p>
      </article>
    )
  }

  const charactersById = new Map(
    roster.map((character) => [character.id, character]),
  )
  const assignedSlots = template.slots.filter(
    ({ characterId }) => characterId !== null,
  )

  return (
    <article className="formation-template-card">
      <div className="formation-template-card__heading">
        <span>範本 {index + 1}</span>
        {unavailableCharacterIds.length > 0 && (
          <small>
            {unavailableCharacterIds.length} 名目前不可用
          </small>
        )}
      </div>

      <input
        type="text"
        value={template.name}
        aria-label={`範本 ${index + 1} 名稱`}
        onChange={(event) =>
          onNameChange(template.id, event.target.value)}
      />

      <div
        className="formation-template-card__members"
        aria-label="範本成員"
      >
        {assignedSlots.length === 0 ? (
          <p>空隊伍</p>
        ) : (
          assignedSlots.map((slot) => {
            const characterId = slot.characterId

            if (characterId === null) {
              return null
            }

            const character = charactersById.get(characterId)

            return (
              <span
                className={
                  character
                    ? undefined
                    : 'formation-template-card__member--unavailable'
                }
                key={slot.slotId}
                title={character ? character.name : '目前不可用'}
              >
                {character?.name.slice(0, 1) ?? '!'}
              </span>
            )
          })
        )}
      </div>

      <div className="formation-template-card__actions">
        <button
          type="button"
          onClick={() => onApply(template)}
        >
          套用
        </button>
        {isChoosingOverwrite && (
          <button
            type="button"
            onClick={() => onOverwrite(template.id)}
          >
            覆蓋這份
          </button>
        )}
      </div>
    </article>
  )
}
