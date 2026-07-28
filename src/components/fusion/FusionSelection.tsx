import {
  FUSION_CONFIG,
} from '../../configs/fusion/fusionConfig.ts'
import type {
  CandidateCharacter,
  RosterCharacter,
} from '../../service/character/characterTypes.ts'
import type {
  FusionTargetSkillType,
  RosterFusionSelection,
} from '../../service/fusion/fusionTypes.ts'
import {
  getCharacterAbilityDetails,
} from '../character/getCharacterAbilityDetails.ts'
import {
  FusionCharacterCard,
} from './FusionCharacterCard.tsx'

interface FusionSelectionProps {
  readonly assignedCharacterIds: ReadonlySet<string>
  readonly candidates: readonly CandidateCharacter[]
  readonly roster: readonly RosterCharacter[]
  readonly selection: RosterFusionSelection
  readonly unavailableCharacterIds: ReadonlySet<string>
  readonly onMainCharacterChange: (characterId: string) => void
  readonly onCandidateMaterialChange: (
    candidateId: string | null,
  ) => void
  readonly onMaterialToggle: (characterId: string) => void
  readonly onTargetSkillChange: (
    targetSkillType: FusionTargetSkillType,
  ) => void
}

function isEverySkillAtMaximumLevel(
  character: RosterCharacter,
): boolean {
  return (
    character.activeSkillProgress.level
      === FUSION_CONFIG.activeSkillProgression.maximumLevel
    && character.passiveAbilityProgress.level
      === FUSION_CONFIG.passiveAbilityProgression.maximumLevel
  )
}

export function FusionSelection({
  assignedCharacterIds,
  candidates,
  roster,
  selection,
  unavailableCharacterIds,
  onCandidateMaterialChange,
  onMainCharacterChange,
  onMaterialToggle,
  onTargetSkillChange,
}: FusionSelectionProps) {
  const mainCharacter = roster.find(
    ({ id }) => id === selection.mainCharacterId,
  )
  const abilityDetails = mainCharacter
    ? getCharacterAbilityDetails(mainCharacter)
    : []
  const activeSkill = abilityDetails.find(
    ({ kind }) => kind === 'active_skill',
  )
  const passiveAbility = abilityDetails.find(
    ({ kind }) => kind === 'passive_ability',
  )
  const selectedMaterialCount =
    selection.rosterMaterialCharacterIds.length
    + (selection.candidateMaterialId === null ? 0 : 1)

  return (
    <div className="fusion-selection">
      <fieldset>
        <legend>1. 選擇保留的主體</legend>
        <div className="fusion-selection__options">
          {roster.map((character) => {
            const isUnavailable =
              unavailableCharacterIds.has(character.id)
            const isMaximum =
              isEverySkillAtMaximumLevel(character)
            const isDisabled = isUnavailable || isMaximum

            return (
              <FusionCharacterCard
                character={character}
                checked={
                  selection.mainCharacterId === character.id
                }
                controlType="radio"
                disabled={isDisabled}
                detail="正式角色 · 合成後保留"
                inputName="fusion-main-character"
                isInCurrentFormation={
                  assignedCharacterIds.has(character.id)
                }
                key={character.id}
                onChange={() =>
                  onMainCharacterChange(character.id)}
                statusMessage={
                  isUnavailable
                    ? '戰鬥中，無法選擇'
                    : isMaximum
                      ? '主動與被動皆已滿級'
                      : undefined
                }
              />
            )
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend>
          2. 多選材料（已選{' '}
          {selectedMaterialCount} 名）
        </legend>
        <div className="fusion-selection__options">
          {roster.map((character) => {
            const isMain =
              selection.mainCharacterId === character.id
            const isUnavailable =
              unavailableCharacterIds.has(character.id)

            return (
              <FusionCharacterCard
                character={character}
                checked={
                  selection.rosterMaterialCharacterIds.includes(
                    character.id,
                  )
                }
                controlType="checkbox"
                disabled={isMain || isUnavailable}
                detail="正式角色 · 合成後消失"
                isInCurrentFormation={
                  assignedCharacterIds.has(character.id)
                }
                key={character.id}
                onChange={() => onMaterialToggle(character.id)}
                statusMessage={
                  isMain
                    ? '目前主體'
                    : isUnavailable
                      ? '戰鬥中，無法作為材料'
                      : undefined
                }
              />
            )
          })}
        </div>
        {candidates.length > 0 ? (
          <div className="fusion-selection__candidate-materials">
            <strong>本批候選人材料（至多一名）</strong>
            <div className="fusion-selection__options">
              {candidates.map((candidate) => {
                const isSelected =
                  selection.candidateMaterialId === candidate.id

                return (
                  <FusionCharacterCard
                    character={candidate}
                    checked={isSelected}
                    controlType="checkbox"
                    detail="候選人 · 不占席位"
                    key={candidate.id}
                    onChange={() =>
                      onCandidateMaterialChange(
                        isSelected ? null : candidate.id,
                      )}
                    statusMessage="合成後消失"
                  />
                )
              })}
            </div>
          </div>
        ) : null}
      </fieldset>

      <fieldset>
        <legend>3. 選擇技能經驗灌注目標</legend>
        {mainCharacter && activeSkill && passiveAbility ? (
          <div className="fusion-selection__targets">
            <label>
              <input
                type="radio"
                name="fusion-target-skill"
                checked={selection.targetSkillType === 'active'}
                disabled={
                  mainCharacter.activeSkillProgress.level
                  === FUSION_CONFIG.activeSkillProgression.maximumLevel
                }
                onChange={() => onTargetSkillChange('active')}
              />
              <span>
                <strong>主動 · {activeSkill.displayName}</strong>
                <small>{activeSkill.progressText}</small>
              </span>
            </label>
            <label>
              <input
                type="radio"
                name="fusion-target-skill"
                checked={selection.targetSkillType === 'passive'}
                disabled={
                  mainCharacter.passiveAbilityProgress.level
                  === FUSION_CONFIG.passiveAbilityProgression.maximumLevel
                }
                onChange={() => onTargetSkillChange('passive')}
              />
              <span>
                <strong>被動 · {passiveAbility.displayName}</strong>
                <small>{passiveAbility.progressText}</small>
              </span>
            </label>
          </div>
        ) : (
          <p className="fusion-selection__guidance">
            先選擇一名主體，才能指定技能經驗灌注目標。
          </p>
        )}
      </fieldset>
    </div>
  )
}
