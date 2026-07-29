import type {
  BattleConfig,
} from '../../../configs/combat/battleConfig.ts'
import type {
  MonsterConfig,
} from '../../../configs/combat/monsters.ts'
import type {
  RosterCharacter,
} from '../../character/characterTypes.ts'
import type {
  BattleSetup,
} from '../../combat/battle/combatTypes.ts'
import {
  createBattleSetup,
} from '../../combat/battle/createBattleSetup.ts'
import type {
  FormationData,
} from '../../combat/formation/formationTypes.ts'
import {
  applyExpeditionAbilities,
} from '../../levels/applyExpeditionAbilities.ts'
import type {
  ExpeditionAbilityConfig,
  StageExpedition,
} from '../../levels/levelTypes.ts'
import type {
  SaveValidationIssue,
} from '../saveTypes.ts'
import {
  addSaveIssue,
  isRecord,
} from './saveValidationHelpers.ts'

export function validateBattleSetup(
  round: Record<string, unknown>,
  battleConfig: BattleConfig,
  monsters: readonly MonsterConfig[],
  abilities: readonly ExpeditionAbilityConfig[],
  issues: SaveValidationIssue[],
): void {
  const session = round.battleSession

  if (
    !isRecord(session)
    || session.kind !== 'encounter'
    || typeof session.stageId !== 'string'
    || typeof session.nodeId !== 'string'
    || !isRecord(session.setup)
    || !isRecord(round.roundMap)
    || !Array.isArray(round.roundMap.sideStages)
    || !isRecord(round.roundMap.finalStage)
    || !Array.isArray(round.roster)
    || !isRecord(round.currentFormation)
    || !isRecord(round.activeExpedition)
  ) {
    return
  }

  const stages = [
    ...round.roundMap.sideStages,
    round.roundMap.finalStage,
  ].filter(isRecord)
  const stage = stages.find(
    (candidate) => candidate.id === session.stageId,
  )

  if (stage === undefined || !Array.isArray(stage.nodes)) {
    return
  }

  const node = stage.nodes.find(
    (candidate) =>
      isRecord(candidate)
      && candidate.id === session.nodeId,
  )

  if (
    !isRecord(node)
    || !isRecord(node.encounter)
    || !Array.isArray(round.activeExpedition.abilityIds)
  ) {
    return
  }

  try {
    const expected = applyExpeditionAbilities({
      abilities,
      abilityIds:
        round.activeExpedition.abilityIds as unknown as readonly string[],
      setup: createBattleSetup({
        battleConfig,
        encounter:
          node.encounter as unknown as Parameters<
            typeof createBattleSetup
          >[0]['encounter'],
        formation:
          round.currentFormation as unknown as FormationData,
        monsters,
        roster: round.roster as unknown as readonly RosterCharacter[],
      }),
    })
    const actual = session.setup as unknown as BattleSetup
    const expedition =
      round.activeExpedition as unknown as StageExpedition

    if (
      stage.id !== expedition.stageId
      || JSON.stringify(expected) !== JSON.stringify(actual)
    ) {
      addSaveIssue(issues, {
        code: 'BATTLE_SETUP_MISMATCH',
        path: 'currentRound.battleSession.setup',
        actualValue: session.setup,
        expected:
          'the deterministic setup derived from the saved encounter and formation',
      })
    }
  } catch {
    addSaveIssue(issues, {
      code: 'BATTLE_SETUP_INVALID',
      path: 'currentRound.battleSession.setup',
      actualValue: session.setup,
      expected:
        'a battle setup reproducible from saved authorities',
    })
  }
}
