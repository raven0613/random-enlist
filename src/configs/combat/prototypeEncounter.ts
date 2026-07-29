import type {
  EncounterConfig,
} from './encounterTypes.ts'
import {
  MONSTERS,
} from './monsters.ts'

const PROTOTYPE_MONSTER_IDS = [
  'moss_slime',
  'moss_slime',
  'iron_tusk',
  'ruin_archer',
  'moss_slime',
  'ember_shaman',
  'iron_tusk',
] as const

export const PROTOTYPE_ENCOUNTER: EncounterConfig = {
  id: 'prototype-ruin-patrol',
  displayName: '遺跡巡邏隊',
  challengeTags: ['frontline', 'backline'],
  enemies: PROTOTYPE_MONSTER_IDS.map(
    (monsterId, index, allMonsterIds) => {
      const monster = MONSTERS.find(({ id }) => id === monsterId)

      if (!monster) {
        throw new Error(
          `Prototype encounter references unknown monster ${monsterId}`,
        )
      }

      return {
        instanceId: `prototype-ruin-patrol:${index + 1}`,
        monsterId,
        positionRatio:
          allMonsterIds.length === 1
            ? 0.5
            : index / (allMonsterIds.length - 1),
        statMultiplier: 1,
        statMultipliers: {
          health: 1,
          attack: 1,
          defense: 1,
        },
        activeSkillLevel: monster.activeSkillLevel,
        activeSkillBranch: monster.activeSkillBranch,
        passiveAbilities: monster.passiveAbilities,
      }
    },
  ),
}
