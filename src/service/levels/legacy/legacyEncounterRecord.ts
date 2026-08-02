export const LEGACY_ENCOUNTER_WAVE_ID = 'legacy'

export function createLegacyEncounterSlotId(index: number): string {
  return `legacy-slot-${index + 1}`
}
