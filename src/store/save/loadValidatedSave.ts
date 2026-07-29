import type {
  SaveDocumentV2,
  SaveRepair,
  SaveValidationIssue,
} from '../../service/save/saveTypes.ts'
import type {
  SaveStorage,
} from '../../service/save/storage/saveStorage.ts'
import {
  validateSaveDocument,
} from '../../service/save/validation/validateSaveDocument.ts'
import type {
  SaveValidationDependencies,
} from '../../service/save/validation/saveValidationTypes.ts'
import {
  readRevisionToken,
} from './saveControllerHelpers.ts'

export type ValidatedSaveLoadResult =
  | {
      readonly ok: true
      readonly document: SaveDocumentV2
      readonly repairs: readonly SaveRepair[]
    }
  | {
      readonly ok: false
      readonly issues: readonly SaveValidationIssue[]
      readonly canRecoverPrevious: boolean
    }

export async function loadValidatedSave({
  input,
  now,
  storage,
  validationDependencies,
}: {
  readonly input: unknown
  readonly now: () => number
  readonly storage: SaveStorage
  readonly validationDependencies: SaveValidationDependencies
}): Promise<ValidatedSaveLoadResult> {
  const validation = validateSaveDocument(
    input,
    validationDependencies,
  )

  if (!validation.ok) {
    const previous = await storage.loadPrevious()
    const previousValidation = previous === null
      ? null
      : validateSaveDocument(
          previous,
          validationDependencies,
        )

    return {
      ok: false,
      issues: validation.issues,
      canRecoverPrevious: previousValidation?.ok === true,
    }
  }

  if (validation.repairs.length === 0) {
    return {
      ok: true,
      document: validation.document,
      repairs: [],
    }
  }

  const repairedDocument: SaveDocumentV2 = {
    ...validation.document,
    revision: validation.document.revision + 1,
    savedAtEpochMilliseconds: Math.max(
      now(),
      validation.document.createdAtEpochMilliseconds,
    ),
  }
  const replacement = await storage.replaceInvalidActive(
    repairedDocument,
    readRevisionToken(input),
  )

  if (!replacement.ok) {
    throw new Error(
      'Save repair stopped because another tab changed the active save',
    )
  }

  return {
    ok: true,
    document: repairedDocument,
    repairs: validation.repairs,
  }
}
