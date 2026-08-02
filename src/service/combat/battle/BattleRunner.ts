import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import {
  advanceBattleStep,
} from './advanceBattleStep.ts'
import {
  createBattleState,
} from './createBattleState.ts'
import type {
  BattleEvent,
  BattleRenderFrame,
  BattleSetup,
  BattleState,
} from './combatTypes.ts'

function cloneBattleState(state: BattleState): BattleState {
  return {
    ...state,
    scenario: state.scenario.type === 'arena'
      ? {
          type: 'arena',
        }
      : {
          ...state.scenario,
          outpost: {
            ...state.scenario.outpost,
          },
          waves: state.scenario.waves.map((wave) => ({
            ...wave,
            combatants: wave.combatants.map((combatant) => ({
              ...combatant,
              stats: {
                ...combatant.stats,
              },
              passiveAbilities:
                combatant.passiveAbilities.map(
                  (passiveAbility) => ({
                    ...passiveAbility,
                  }),
                ),
            })),
          })),
        },
    combatants: state.combatants.map((combatant) => ({
      ...combatant,
      stats: {
        ...combatant.stats,
      },
      passiveAbilities: combatant.passiveAbilities.map(
        (passiveAbility) => ({
          ...passiveAbility,
        }),
      ),
      resolvedPassiveAbilities:
        combatant.resolvedPassiveAbilities.map(
          (passiveAbility) => ({
            ...passiveAbility,
            effects: passiveAbility.effects.map(
              (effect) => ({
                ...effect,
              }),
            ),
          }),
        ),
      passiveRuntimeState: {
        countersByEffectId: {
          ...combatant.passiveRuntimeState.countersByEffectId,
        },
        armedEffectIds: [
          ...combatant.passiveRuntimeState.armedEffectIds,
        ],
        consumedEffectIds: [
          ...combatant.passiveRuntimeState.consumedEffectIds,
        ],
        lastTriggeredGroupIdByEffectId: {
          ...combatant.passiveRuntimeState
            .lastTriggeredGroupIdByEffectId,
        },
        nextAvailableTimeByEffectId: {
          ...combatant.passiveRuntimeState
            .nextAvailableTimeByEffectId,
        },
      },
      statuses: combatant.statuses.map((status) => ({
        ...status,
        tags: [...status.tags],
        snapshot: {
          ...status.snapshot,
        },
        payload: {
          ...status.payload,
        },
      })),
      currentAction: combatant.currentAction === null
        ? null
        : {
            ...combatant.currentAction,
          },
    })),
    projectiles: state.projectiles.map((projectile) => ({
      ...projectile,
      payload: {
        ...projectile.payload,
      },
    })),
    areas: state.areas.map((area) => ({
      ...area,
    })),
  }
}

export class BattleRunner {
  readonly #battleConfig: BattleConfig
  #accumulatedSeconds = 0
  #currentState: BattleState
  #previousState: BattleState

  public constructor(
    setup: BattleSetup,
    battleConfig: BattleConfig,
  ) {
    this.#battleConfig = battleConfig
    this.#currentState = createBattleState(setup, battleConfig)
    this.#previousState = this.#currentState
  }

  public advance(elapsedSeconds: number): readonly BattleEvent[] {
    if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) {
      throw new Error(
        `BattleRunner received invalid elapsed seconds: ${elapsedSeconds}`,
      )
    }

    const acceptedSeconds = Math.min(
      elapsedSeconds,
      this.#battleConfig.maximumAdvanceSecondsPerTick,
    )
    const events: BattleEvent[] = []

    this.#accumulatedSeconds += acceptedSeconds

    while (
      this.#accumulatedSeconds + Number.EPSILON
      >= this.#battleConfig.fixedStepSeconds
    ) {
      this.#previousState = this.#currentState

      const stepResult = advanceBattleStep(
        this.#currentState,
        this.#battleConfig,
      )

      this.#currentState = stepResult.state
      this.#accumulatedSeconds -=
        this.#battleConfig.fixedStepSeconds
      events.push(...stepResult.events)

      if (this.#currentState.phase === 'finished') {
        this.#accumulatedSeconds = 0
        break
      }
    }

    return events
  }

  public advanceElapsedTime(
    elapsedSeconds: number,
  ): readonly BattleEvent[] {
    if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) {
      throw new Error(
        `BattleRunner received invalid elapsed seconds: ${elapsedSeconds}`,
      )
    }

    const events: BattleEvent[] = []
    let remainingSeconds = elapsedSeconds

    while (
      remainingSeconds > 0
      && this.#currentState.phase !== 'finished'
    ) {
      const batchSeconds = Math.min(
        remainingSeconds,
        this.#battleConfig.maximumAdvanceSecondsPerTick,
      )

      events.push(...this.advance(batchSeconds))
      remainingSeconds -= batchSeconds
    }

    return events
  }

  public getSnapshot(): BattleState {
    return cloneBattleState(this.#currentState)
  }

  public getRenderFrame(): BattleRenderFrame {
    return {
      previous: this.#previousState,
      current: this.#currentState,
      interpolationAlpha:
        this.#currentState.phase === 'finished'
          ? 1
          : Math.min(
              1,
              this.#accumulatedSeconds
                / this.#battleConfig.fixedStepSeconds,
            ),
    }
  }
}
