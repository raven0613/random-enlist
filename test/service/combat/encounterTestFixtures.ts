import type {
  EncounterConfig,
} from '../../../src/configs/combat/encounterTypes.ts'
import {
  MONSTERS,
} from '../../../src/configs/combat/monsters.ts'

const TEST_MONSTER_IDS = [
  'moss_slime',
  'moss_slime',
  'iron_tusk',
  'ruin_archer',
  'moss_slime',
  'ember_shaman',
  'iron_tusk',
] as const

export const MULTI_MEMBER_TEST_ENCOUNTER: EncounterConfig = {
  id: 'multi-member-test-encounter',
  displayName: '多成員測試遭遇',
  challengeTags: ['frontline', 'backline'],
  waves: [{
    id: 'main',
    arrivalTimeSeconds: 0,
    enemies: TEST_MONSTER_IDS.map(
      (monsterId, index, allMonsterIds) => {
        const monster = MONSTERS.find(({ id }) => id === monsterId)

        if (!monster) {
          throw new Error(
            `Test encounter references unknown monster ${monsterId}`,
          )
        }

        return {
          instanceId: `multi-member-test:main:${index + 1}`,
          monsterId,
          positionRatio:
            allMonsterIds.length === 1
              ? 0.5
              : index / (allMonsterIds.length - 1),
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
  }],
}
