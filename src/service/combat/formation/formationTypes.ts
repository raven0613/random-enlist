export interface FormationSlot {
  readonly slotId: string
  readonly characterId: string | null
  readonly positionX: number
}

export interface FormationData {
  readonly id: string
  readonly name: string
  readonly slots: readonly FormationSlot[]
}

export type FormationMutationFailureReason =
  | 'character_not_found'
  | 'duplicate_character'
  | 'formation_full'
  | 'position_out_of_range'

export type FormationMutationResult =
  | {
      readonly ok: true
      readonly formation: FormationData
    }
  | {
      readonly ok: false
      readonly reason: FormationMutationFailureReason
    }

export type FormationValidationFailureReason =
  | 'duplicate_character'
  | 'duplicate_slot'
  | 'formation_size_mismatch'
  | 'position_out_of_range'
  | 'template_capacity_exceeded'

export type SaveFormationTemplateResult =
  | {
      readonly ok: true
      readonly templates: readonly FormationData[]
    }
  | {
      readonly ok: false
      readonly reason:
        | FormationValidationFailureReason
        | 'overwrite_required'
        | 'template_not_found'
    }

export type RenameFormationTemplateResult =
  | {
      readonly ok: true
    }
  | {
      readonly ok: false
      readonly reason: 'template_not_found'
    }

export interface ApplyFormationTemplateResult {
  readonly formation: FormationData
  readonly unavailableCharacterIds: readonly string[]
}

export type FormationValidationResult =
  | {
      readonly ok: true
    }
  | {
      readonly ok: false
      readonly reason: FormationValidationFailureReason
    }
