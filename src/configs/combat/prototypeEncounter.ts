import type {
  MonsterId,
} from './monsters.ts'

export interface EncounterConfig {
  readonly id: string
  readonly displayName: string
  readonly monsterIds: readonly string[]
}

export const PROTOTYPE_ENCOUNTER = {
  id: 'prototype-ruin-patrol',
  displayName: '遺跡巡邏隊',
  monsterIds: [
    // 'moss_slime',
    // 'moss_slime',
    'iron_tusk',
    // 'ruin_archer',
    // 'moss_slime',
    // 'ember_shaman',
    'iron_tusk',
  ] satisfies readonly MonsterId[],
} as const satisfies EncounterConfig
