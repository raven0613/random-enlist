import type {
  FormationData,
} from '../combat/formation/formationTypes.ts'

interface GetUnavailableFusionCharacterIdsOptions {
  readonly battleStatus: 'preparing' | 'fighting' | 'finished'
  readonly currentFormation: FormationData
}

export function getUnavailableFusionCharacterIds({
  battleStatus,
  currentFormation,
}: GetUnavailableFusionCharacterIdsOptions): ReadonlySet<string> {
  if (battleStatus !== 'fighting') {
    return new Set()
  }

  return new Set(
    currentFormation.slots.flatMap(({ characterId }) =>
      characterId === null ? [] : [characterId]),
  )
}
