import type {
  FormationConfig,
} from '../../configs/combat/formationConfig.ts'
import {
  moveFormationMember,
} from '../../service/combat/formation/formationOperations.ts'
import type {
  FormationData,
  FormationMutationResult,
} from '../../service/combat/formation/formationTypes.ts'

interface CurrentFormationPositionSnapshot {
  readonly battleStatus: 'preparing' | 'fighting' | 'finished'
  readonly currentFormation: FormationData
}

export type MoveCurrentFormationMemberResult =
  | FormationMutationResult
  | {
      readonly ok: false
      readonly reason: 'formation_locked'
    }

export interface CurrentFormationPositionStoreActions {
  readonly moveCurrentFormationMember: (
    characterId: string,
    positionX: number,
  ) => MoveCurrentFormationMemberResult
}

interface CreateCurrentFormationPositionStoreActionsOptions {
  readonly config: FormationConfig
  readonly get: () => CurrentFormationPositionSnapshot
  readonly set: (
    state: Pick<
      CurrentFormationPositionSnapshot,
      'currentFormation'
    >,
  ) => void
}

export function createCurrentFormationPositionStoreActions({
  config,
  get,
  set,
}: CreateCurrentFormationPositionStoreActionsOptions):
  CurrentFormationPositionStoreActions {
  return {
    moveCurrentFormationMember: (characterId, positionX) => {
      const state = get()

      if (state.battleStatus !== 'preparing') {
        return {
          ok: false,
          reason: 'formation_locked',
        }
      }

      const result = moveFormationMember({
        characterId,
        config,
        formation: state.currentFormation,
        positionX,
      })

      if (!result.ok) {
        return result
      }

      set({
        currentFormation: result.formation,
      })

      return result
    },
  }
}
