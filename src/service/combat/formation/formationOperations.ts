import type {
  FormationConfig,
} from '../../../configs/combat/formationConfig.ts'
import type {
  ApplyFormationTemplateResult,
  FormationData,
  FormationMutationResult,
  FormationSlot,
  FormationValidationResult,
  SaveFormationTemplateResult,
} from './formationTypes.ts'

interface CreateEmptyFormationInput {
  readonly config: FormationConfig
  readonly formationId: string
  readonly formationName: string
}

interface AssignFormationMemberInput {
  readonly characterId: string
  readonly config: FormationConfig
  readonly formation: FormationData
  readonly positionX?: number
}

interface MoveFormationMemberInput {
  readonly characterId: string
  readonly config: FormationConfig
  readonly formation: FormationData
  readonly positionX: number
}

interface SaveFormationTemplateInput {
  readonly config: FormationConfig
  readonly currentFormation: FormationData
  readonly overwriteTemplateId?: string
  readonly templates: readonly FormationData[]
}

interface ApplyFormationTemplateInput {
  readonly availableCharacterIds: ReadonlySet<string>
  readonly currentFormationId: string
  readonly template: FormationData
}

interface ValidateFormationCollectionInput {
  readonly config: FormationConfig
  readonly currentFormation: FormationData
  readonly templates: readonly FormationData[]
}

function createDefaultSlots(
  config: FormationConfig,
): readonly FormationSlot[] {
  const positionRange =
    config.maximumPositionX - config.minimumPositionX
  const positionDivisor = Math.max(
    1,
    config.maxPlayerFormationSize - 1,
  )

  return Array.from(
    {
      length: config.maxPlayerFormationSize,
    },
    (_, slotIndex) => ({
      slotId: `formation-slot-${slotIndex + 1}`,
      characterId: null,
      positionX: Number(
        (
          config.minimumPositionX
          + positionRange * (slotIndex / positionDivisor)
        ).toFixed(6),
      ),
    }),
  )
}

function isPositionInRange(
  positionX: number,
  config: FormationConfig,
): boolean {
  return Number.isFinite(positionX)
    && positionX >= config.minimumPositionX
    && positionX <= config.maximumPositionX
}

function cloneSlots(
  slots: readonly FormationSlot[],
): readonly FormationSlot[] {
  return slots.map((slot) => ({
    ...slot,
  }))
}

function cloneFormation(
  formation: FormationData,
  formationId = formation.id,
): FormationData {
  return {
    id: formationId,
    name: formation.name,
    slots: cloneSlots(formation.slots),
  }
}

function createNextTemplateIdentifier(
  templates: readonly FormationData[],
): string {
  const usedIdentifiers = new Set(
    templates.map(({ id }) => id),
  )
  let templateNumber = 1
  let candidateIdentifier = `formation-template-${templateNumber}`

  while (usedIdentifiers.has(candidateIdentifier)) {
    templateNumber += 1
    candidateIdentifier = `formation-template-${templateNumber}`
  }

  return candidateIdentifier
}

function validateSingleFormation(
  formation: FormationData,
  config: FormationConfig,
): FormationValidationResult {
  if (formation.slots.length !== config.maxPlayerFormationSize) {
    return {
      ok: false,
      reason: 'formation_size_mismatch',
    }
  }

  const slotIdentifiers = formation.slots.map(
    ({ slotId }) => slotId,
  )

  if (new Set(slotIdentifiers).size !== slotIdentifiers.length) {
    return {
      ok: false,
      reason: 'duplicate_slot',
    }
  }

  const characterIdentifiers = formation.slots.flatMap(
    ({ characterId }) => characterId === null ? [] : [characterId],
  )

  if (
    new Set(characterIdentifiers).size
    !== characterIdentifiers.length
  ) {
    return {
      ok: false,
      reason: 'duplicate_character',
    }
  }

  if (
    formation.slots.some(
      ({ positionX }) => !isPositionInRange(positionX, config),
    )
  ) {
    return {
      ok: false,
      reason: 'position_out_of_range',
    }
  }

  return {
    ok: true,
  }
}

export function createEmptyFormation({
  config,
  formationId,
  formationName,
}: CreateEmptyFormationInput): FormationData {
  return {
    id: formationId,
    name: formationName,
    slots: createDefaultSlots(config),
  }
}

export function assignFormationMember({
  characterId,
  config,
  formation,
  positionX,
}: AssignFormationMemberInput): FormationMutationResult {
  if (
    formation.slots.some(
      (slot) => slot.characterId === characterId,
    )
  ) {
    return {
      ok: false,
      reason: 'duplicate_character',
    }
  }

  const availableSlot = formation.slots.find(
    ({ characterId: assignedCharacterId }) =>
      assignedCharacterId === null,
  )

  if (!availableSlot) {
    return {
      ok: false,
      reason: 'formation_full',
    }
  }

  const nextPositionX = positionX ?? availableSlot.positionX

  if (!isPositionInRange(nextPositionX, config)) {
    return {
      ok: false,
      reason: 'position_out_of_range',
    }
  }

  return {
    ok: true,
    formation: {
      ...formation,
      slots: formation.slots.map((slot) =>
        slot.slotId === availableSlot.slotId
          ? {
              ...slot,
              characterId,
              positionX: nextPositionX,
            }
          : {
              ...slot,
            },
      ),
    },
  }
}

export function toggleFormationMember({
  characterId,
  config,
  formation,
}: AssignFormationMemberInput): FormationMutationResult {
  if (
    formation.slots.some(
      (slot) => slot.characterId === characterId,
    )
  ) {
    return {
      ok: true,
      formation: removeFormationMember(formation, characterId),
    }
  }

  return assignFormationMember({
    characterId,
    config,
    formation,
  })
}

export function moveFormationMember({
  characterId,
  config,
  formation,
  positionX,
}: MoveFormationMemberInput): FormationMutationResult {
  if (!isPositionInRange(positionX, config)) {
    return {
      ok: false,
      reason: 'position_out_of_range',
    }
  }

  if (
    !formation.slots.some(
      (slot) => slot.characterId === characterId,
    )
  ) {
    return {
      ok: false,
      reason: 'character_not_found',
    }
  }

  return {
    ok: true,
    formation: {
      ...formation,
      slots: formation.slots.map((slot) =>
        slot.characterId === characterId
          ? {
              ...slot,
              positionX,
            }
          : {
              ...slot,
            },
      ),
    },
  }
}

export function removeFormationMember(
  formation: FormationData,
  characterId: string,
): FormationData {
  return removeFormationMembers(formation, [characterId])
}

export function removeFormationMembers(
  formation: FormationData,
  characterIds: readonly string[],
): FormationData {
  if (characterIds.length === 0) {
    return formation
  }

  const characterIdSet = new Set(characterIds)

  if (
    !formation.slots.some(
      ({ characterId }) =>
        characterId !== null
        && characterIdSet.has(characterId),
    )
  ) {
    return formation
  }

  return {
    ...formation,
    slots: formation.slots.map((slot) =>
      slot.characterId !== null
      && characterIdSet.has(slot.characterId)
        ? {
            ...slot,
            characterId: null,
          }
        : {
            ...slot,
          },
    ),
  }
}

export function getFormationCharacterIds(
  formation: FormationData,
): readonly string[] {
  return formation.slots.flatMap(({ characterId }) =>
    characterId === null ? [] : [characterId],
  )
}

export function renameFormation(
  formation: FormationData,
  name: string,
): FormationData {
  return {
    ...formation,
    name,
    slots: cloneSlots(formation.slots),
  }
}

export function saveFormationTemplate({
  config,
  currentFormation,
  overwriteTemplateId,
  templates,
}: SaveFormationTemplateInput): SaveFormationTemplateResult {
  if (overwriteTemplateId !== undefined) {
    const overwriteIndex = templates.findIndex(
      ({ id }) => id === overwriteTemplateId,
    )

    if (overwriteIndex < 0) {
      return {
        ok: false,
        reason: 'template_not_found',
      }
    }

    return {
      ok: true,
      templates: templates.map((template, templateIndex) =>
        templateIndex === overwriteIndex
          ? cloneFormation(currentFormation, template.id)
          : cloneFormation(template),
      ),
    }
  }

  if (templates.length >= config.maxFormationTemplateCount) {
    return {
      ok: false,
      reason: 'overwrite_required',
    }
  }

  return {
    ok: true,
    templates: [
      ...templates.map((template) => cloneFormation(template)),
      cloneFormation(
        currentFormation,
        createNextTemplateIdentifier(templates),
      ),
    ],
  }
}

export function applyFormationTemplate({
  availableCharacterIds,
  currentFormationId,
  template,
}: ApplyFormationTemplateInput): ApplyFormationTemplateResult {
  const unavailableCharacterIds: string[] = []
  const slots = template.slots.map((slot) => {
    if (
      slot.characterId === null
      || availableCharacterIds.has(slot.characterId)
    ) {
      return {
        ...slot,
      }
    }

    unavailableCharacterIds.push(slot.characterId)

    return {
      ...slot,
      characterId: null,
    }
  })

  return {
    formation: {
      id: currentFormationId,
      name: template.name,
      slots,
    },
    unavailableCharacterIds,
  }
}

export function getUnavailableFormationCharacterIds(
  formation: FormationData,
  availableCharacterIds: ReadonlySet<string>,
): readonly string[] {
  return formation.slots.flatMap(({ characterId }) => {
    if (
      characterId === null
      || availableCharacterIds.has(characterId)
    ) {
      return []
    }

    return [characterId]
  })
}

export function validateFormationCollection({
  config,
  currentFormation,
  templates,
}: ValidateFormationCollectionInput): FormationValidationResult {
  if (templates.length > config.maxFormationTemplateCount) {
    return {
      ok: false,
      reason: 'template_capacity_exceeded',
    }
  }

  const formations = [
    currentFormation,
    ...templates,
  ]

  for (const formation of formations) {
    const validationResult = validateSingleFormation(
      formation,
      config,
    )

    if (!validationResult.ok) {
      return validationResult
    }
  }

  return {
    ok: true,
  }
}
